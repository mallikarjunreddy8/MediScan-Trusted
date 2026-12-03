# Dataset

**Fake vs Real Medicine Dataset (images)**, Kaggle, by S. K. Jha:
https://www.kaggle.com/datasets/surajkumarjha1/fake-vs-real-medicine-datasets-images

Kept exactly as downloaded, so the results in the paper can be reproduced. Used only by
`training/train_classifier.py`; the app itself does not need it.

| Folder | Fake | Real |
|---|---|---|
| `kaggle/dataset/train/` | 240 | 421 |
| `kaggle/dataset/val/` | 167 | 286 |
| `kaggle/dataset/test/` | 162 | 287 |
| `kaggle/dataset/Fake`, `kaggle/dataset/Real` | 240 | 421 |

The top-level `Fake/` and `Real/` folders are an exact copy of `train/` that ships inside the archive.
Together with re-saved and resized copies, the 2,224 photos contain only **508 distinct packs**, which is
why the training script groups near-duplicates (64-bit difference hash, Hamming distance ≤ 6) before splitting.

**Known bias:** the "Fake" class is mostly genuine Chinese-market medicines, the "Real" class Indian ones.
A model trained on it learns country of origin, not counterfeiting (see the paper, Section VIII).
