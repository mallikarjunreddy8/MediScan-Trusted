"""
Trains MediScan's packaging classifier (genuine vs counterfeit) on real labelled photos
and exports it for the phone app.

Data layout (any depth; the class is taken from the nearest folder named like real/fake):
    ../data/<dataset>/**/Real|Genuine|Authentic/*.jpg
    ../data/<dataset>/**/Fake|Counterfeit/*.jpg

Honest evaluation:
  * The dataset's own train/val/test split is NOT trusted: near-duplicate photos (same pack,
    re-saved, resized, slightly cropped) are grouped with a perceptual hash, and every group
    goes entirely into one split. Otherwise the test set "remembers" training photos and the
    accuracy is inflated.
  * Results are reported on a held-out test split never used for training or model choice.

Usage:  py train_classifier.py              (CPU is fine: ~10–30 min for a few thousand photos)
Outputs ../app/model/packaging.onnx, ../app/model/packaging.json, ../training/report.json
"""

import json
import random
import re
import time
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
from PIL import Image, ImageFile
from torch.utils.data import DataLoader, Dataset
from torchvision import models, transforms

ImageFile.LOAD_TRUNCATED_IMAGES = True
HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "data"
MODEL_DIR = HERE.parent / "app" / "model"
SEED, SIZE, EPOCHS, BATCH = 42, 224, 12, 32
CLASSES = ["genuine", "counterfeit"]
REAL = re.compile(r"^(real|genuine|authentic|original)$", re.I)
FAKE = re.compile(r"^(fake|counterfeit|falsified|spurious)$", re.I)
EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
MEAN, STD = [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]

random.seed(SEED); np.random.seed(SEED); torch.manual_seed(SEED)
torch.set_num_threads(max(1, (torch.get_num_threads() or 4)))


# ---------------------------------------------------------------- collect & de-duplicate
def label_of(path):
    for part in reversed(path.parts[:-1]):
        if REAL.match(part): return 0
        if FAKE.match(part): return 1
    return None


def dhash(path, size=8):
    """64-bit difference hash: near-identical photos get hashes a few bits apart."""
    with Image.open(path) as im:
        g = np.asarray(im.convert("L").resize((size + 1, size), Image.BILINEAR), dtype=np.int16)
    bits = (g[:, 1:] > g[:, :-1]).flatten()
    return int("".join("1" if b else "0" for b in bits), 2)


def group_near_duplicates(items, max_bits=6):
    """Union-find over photos whose hashes differ by <= max_bits."""
    parent = list(range(len(items)))
    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]; i = parent[i]
        return i
    hashes = [h for _, _, h in items]
    for i in range(len(items)):
        for j in range(i + 1, len(items)):
            if bin(hashes[i] ^ hashes[j]).count("1") <= max_bits:
                parent[find(i)] = find(j)
    groups = defaultdict(list)
    for i in range(len(items)):
        groups[find(i)].append(i)
    return list(groups.values())


def collect():
    items, skipped = [], 0
    for p in DATA.rglob("*"):
        if p.suffix.lower() not in EXTS: continue
        y = label_of(p)
        if y is None: skipped += 1; continue
        try: items.append((p, y, dhash(p)))
        except Exception: skipped += 1
    print(f"found {len(items)} labelled photos ({skipped} skipped: unlabelled or unreadable)")
    return items


def split(items, groups, test_frac=0.2, val_frac=0.15):
    """Stratified group split: every near-duplicate group lands in exactly one split."""
    by_label = defaultdict(list)
    for g in groups:
        by_label[Counter(items[i][1] for i in g).most_common(1)[0][0]].append(g)
    out = {"train": [], "val": [], "test": []}
    for gs in by_label.values():
        random.shuffle(gs)
        n = sum(len(g) for g in gs); acc = 0
        for g in gs:
            frac = acc / max(1, n)
            key = "test" if frac < test_frac else "val" if frac < test_frac + val_frac else "train"
            out[key] += [items[i] for i in g]; acc += len(g)
    return out


# ---------------------------------------------------------------- data
TRAIN_TF = transforms.Compose([
    transforms.RandomResizedCrop(SIZE, scale=(0.6, 1.0), ratio=(0.75, 1.33)),
    transforms.RandomRotation(12),
    transforms.ColorJitter(0.35, 0.35, 0.3, 0.03),
    transforms.RandomApply([transforms.GaussianBlur(5, (0.1, 2.0))], p=0.3),
    transforms.ToTensor(), transforms.Normalize(MEAN, STD),
])
EVAL_TF = transforms.Compose([transforms.Resize(int(SIZE * 1.14)), transforms.CenterCrop(SIZE),
                              transforms.ToTensor(), transforms.Normalize(MEAN, STD)])


class Photos(Dataset):
    def __init__(self, items, tf): self.items, self.tf = items, tf
    def __len__(self): return len(self.items)
    def __getitem__(self, i):
        p, y, _ = self.items[i]
        with Image.open(p) as im:
            return self.tf(im.convert("RGB")), y


# ---------------------------------------------------------------- model
def build_model():
    m = models.mobilenet_v3_large(weights=models.MobileNet_V3_Large_Weights.IMAGENET1K_V2)
    for p in m.features[:-4].parameters():  # keep early ImageNet features; adapt the last blocks + head
        p.requires_grad = False
    m.classifier[3] = nn.Linear(m.classifier[3].in_features, len(CLASSES))
    return m


@torch.no_grad()
def predict(m, loader):
    m.eval(); probs, ys = [], []
    for x, y in loader:
        probs.append(torch.softmax(m(x), 1)[:, 1]); ys.append(y)
    return torch.cat(probs).numpy(), torch.cat(ys).numpy()


def metrics(p_fake, y, thr):
    pred = (p_fake >= thr).astype(int)
    tp = int(((pred == 1) & (y == 1)).sum()); tn = int(((pred == 0) & (y == 0)).sum())
    fp = int(((pred == 1) & (y == 0)).sum()); fn = int(((pred == 0) & (y == 1)).sum())
    order = np.argsort(-p_fake); ranks = np.empty(len(y)); ranks[order] = np.arange(len(y))
    pos, neg = (y == 1).sum(), (y == 0).sum()
    auc = float(((neg + pos - ranks)[y == 1].sum() - pos * (pos + 1) / 2) / max(1, pos * neg)) if pos and neg else None
    return {
        "n": int(len(y)), "accuracy": (tp + tn) / max(1, len(y)),
        "counterfeit_recall": tp / max(1, tp + fn),     # fakes caught
        "counterfeit_precision": tp / max(1, tp + fp),  # flagged items that really were fake
        "genuine_recall": tn / max(1, tn + fp),         # genuine packs correctly cleared
        "confusion": {"genuine->genuine": tn, "genuine->counterfeit": fp, "counterfeit->genuine": fn, "counterfeit->counterfeit": tp},
        "auc": auc,
    }


def main():
    items = collect()
    if len(items) < 50 or len({y for _, y, _ in items}) < 2:
        raise SystemExit("Not enough labelled photos in ../data (need Real/Fake folders). Download the dataset first.")
    groups = group_near_duplicates(items)
    dup = sum(len(g) - 1 for g in groups if len(g) > 1)
    print(f"{len(groups)} distinct packs after merging {dup} near-duplicate photos")
    parts = split(items, groups)
    for k, v in parts.items():
        print(f"  {k:5}: {len(v):5} photos  ({Counter(CLASSES[y] for _, y, _ in v)})")

    counts = Counter(y for _, y, _ in parts["train"])
    weights = torch.tensor([len(parts["train"]) / (2 * counts[c]) for c in range(2)], dtype=torch.float)
    tl = DataLoader(Photos(parts["train"], TRAIN_TF), batch_size=BATCH, shuffle=True, num_workers=0)
    vl = DataLoader(Photos(parts["val"], EVAL_TF), batch_size=64, num_workers=0)
    te = DataLoader(Photos(parts["test"], EVAL_TF), batch_size=64, num_workers=0)

    m = build_model()
    opt = torch.optim.AdamW([p for p in m.parameters() if p.requires_grad], lr=1e-3, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, EPOCHS)
    loss_fn = nn.CrossEntropyLoss(weight=weights, label_smoothing=0.05)
    best, best_state, history = -1, None, []
    for ep in range(EPOCHS):
        m.train(); t0 = time.time(); total = 0
        for x, y in tl:
            opt.zero_grad(); loss = loss_fn(m(x), y); loss.backward(); opt.step(); total += loss.item() * len(y)
        sched.step()
        pv, yv = predict(m, vl); mv = metrics(pv, yv, 0.5)
        score = (mv["counterfeit_recall"] + mv["genuine_recall"]) / 2  # balanced accuracy
        history.append({"epoch": ep + 1, "loss": total / len(tl.dataset), "val_balanced_acc": score})
        print(f"epoch {ep+1:2}/{EPOCHS} loss {total/len(tl.dataset):.3f} val balanced acc {score:.3f} ({time.time()-t0:.0f}s)")
        if score > best: best, best_state = score, {k: v.clone() for k, v in m.state_dict().items()}
    m.load_state_dict(best_state)

    # Decision thresholds chosen on VALIDATION only, then frozen for the test set:
    #   fake_thr: say "counterfeit" only above this (keeps false alarms on genuine packs <= 10%)
    #   genuine_thr: say "genuine-looking" only below this (catches >= 90% of fakes); in between = uncertain
    pv, yv = predict(m, vl)
    cand = np.linspace(0.05, 0.95, 91)
    fake_thr = min((t for t in cand if ((pv >= t) & (yv == 0)).sum() <= 0.10 * max(1, (yv == 0).sum())), default=0.9)
    genuine_thr = max((t for t in cand if ((pv < t) & (yv == 1)).sum() <= 0.10 * max(1, (yv == 1).sum())), default=0.1)
    genuine_thr = min(genuine_thr, fake_thr)

    pt, yt = predict(m, te)
    test = metrics(pt, yt, 0.5)
    uncertain = float(((pt >= genuine_thr) & (pt < fake_thr)).mean())
    confident = (pt < genuine_thr) | (pt >= fake_thr)
    test_confident = metrics(pt[confident], yt[confident], fake_thr) if confident.any() else None
    print("\nTEST (never seen in training):", json.dumps(test, indent=1))
    print(f"with thresholds genuine<{genuine_thr:.2f} / counterfeit>={fake_thr:.2f}: {uncertain:.0%} of test photos 'uncertain'")

    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    m.eval()
    torch.onnx.export(m, torch.randn(1, 3, SIZE, SIZE), MODEL_DIR / "packaging.onnx", input_names=["image"],
                      output_names=["logits"], dynamic_axes={"image": {0: "n"}, "logits": {0: "n"}}, opset_version=17, dynamo=False)
    meta = {"classes": CLASSES, "size": SIZE, "mean": MEAN, "std": STD,
            "genuine_threshold": float(genuine_thr), "counterfeit_threshold": float(fake_thr),
            "test": {"accuracy": test["accuracy"], "auc": test["auc"], "counterfeit_recall": test["counterfeit_recall"],
                     "genuine_recall": test["genuine_recall"], "uncertain_share": uncertain, "n": test["n"]}}
    (MODEL_DIR / "packaging.json").write_text(json.dumps(meta, indent=1))
    report = {"photos": len(items), "distinct_packs": len(groups), "near_duplicates_merged": dup,
              "split_sizes": {k: len(v) for k, v in parts.items()}, "history": history,
              "thresholds": {"genuine": genuine_thr, "counterfeit": fake_thr}, "test_at_0.5": test,
              "test_confident_only": test_confident, "test_uncertain_share": uncertain}
    (HERE / "report.json").write_text(json.dumps(report, indent=1))
    print(f"\nsaved {MODEL_DIR/'packaging.onnx'} and report.json")


if __name__ == "__main__":
    main()
