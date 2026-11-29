from pathlib import Path
import csv
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
FONT = Path(r"C:\Windows\Fonts\arial.ttf")
BOLD = Path(r"C:\Windows\Fonts\arialbd.ttf")

def font(size, bold=False):
    return ImageFont.truetype(str(BOLD if bold else FONT), size)

def box(draw, xy, title, lines=(), fill="#F2F7FF", outline="#315B96"):
    draw.rounded_rectangle(xy, radius=18, fill=fill, outline=outline, width=3)
    x1,y1,x2,y2=xy
    draw.text(((x1+x2)/2,y1+18),title,font=font(25,True),fill="#102A4F",anchor="ma")
    y=y1+58
    for line in lines:
        draw.text(((x1+x2)/2,y),line,font=font(18),fill="#334E73",anchor="ma"); y+=27

def arrow(draw, start, end, color="#315B96", width=5):
    draw.line([start,end],fill=color,width=width)
    import math
    a=math.atan2(end[1]-start[1],end[0]-start[0])
    pts=[end,(end[0]-18*math.cos(a-.55),end[1]-18*math.sin(a-.55)),(end[0]-18*math.cos(a+.55),end[1]-18*math.sin(a+.55))]
    draw.polygon(pts,fill=color)

def architecture():
    im=Image.new("RGB",(1800,1050),"white"); d=ImageDraw.Draw(im)
    d.text((900,45),"MediScan Trusted: evidence pipeline",font=font(40,True),fill="#0B1E3F",anchor="ma")
    box(d,(70,150,360,310),"User input",("Package photos","Typed batch / signed QR"))
    box(d,(510,130,850,330),"Perception agent",("PaddleOCR PP-OCRv5","QR / DataMatrix parsing","Batch and date extraction"))
    arrow(d,(360,230),(510,230))
    modules=[
        ((1010,100,1370,240),"Record agent",("CDSCO alert lookup",)),
        ((1410,100,1750,240),"Authenticity agent",("ECDSA serial registry",)),
        ((1010,300,1370,440),"Packaging agent",("Reference similarity",)),
        ((1410,300,1750,440),"Alternative agent",("PMBI exact composition",)),
    ]
    for xy,t,ls in modules: box(d,xy,t,ls)
    for y in (170,370): arrow(d,(850,230),(1010,y))
    for y in (170,370): arrow(d,(850,230),(1410,y))
    box(d,(630,560,1170,780),"Decision agent",("Safety-first deterministic rules","Explainable evidence and confidence","Uncertainty preserved"),fill="#E8FFF5",outline="#139B67")
    for x in (1190,1580): arrow(d,(x,440),(1050 if x==1190 else 1130,560),color="#139B67")
    box(d,(690,865,1110,1000),"User result",("Verdict + evidence","Pharmacist / laboratory referral"),fill="#FFF7E8",outline="#D97706")
    arrow(d,(900,780),(900,865),color="#D97706")
    im.save(ASSETS/"architecture.png")

def agents():
    im=Image.new("RGB",(1700,800),"white"); d=ImageDraw.Draw(im)
    d.text((850,45),"Mesa supply-chain agents and interactions",font=font(40,True),fill="#0B1E3F",anchor="ma")
    xs=[80,420,800,1180,1500]; names=["Manufacturer","Distributor","Pharmacy","Scanner","Consumer result"]
    subs=["issues unique serials","routes inventory","dispenses package","verifies and records","evidence shown"]
    for x,n,s in zip(xs,names,subs): box(d,(x,290,x+260,470),n,(s,))
    for x in (340,680,1060,1440): arrow(d,(x,380),(x+80,380))
    box(d,(520,80,870,230),"Counterfeiter",("copies signed serial","or invents unsigned code"),fill="#FFF0EF",outline="#C8261B")
    arrow(d,(695,230),(800,310),color="#C8261B")
    box(d,(900,570,1420,735),"Emergent clone evidence",("First copied code can pass","Later duplicate scans raise serial risk"),fill="#FFF7E8",outline="#D97706")
    arrow(d,(1310,470),(1230,570),color="#D97706")
    im.save(ASSETS/"mesa-agents.png")

def mesa_chart():
    rows=list(csv.DictReader(open(HERE.parent/"simulation"/"results"/"scenario_summary.csv",encoding="utf-8")))
    im=Image.new("RGB",(1500,900),"white"); d=ImageDraw.Draw(im)
    d.text((750,38),"Synthetic Mesa experiment (20 repetitions, 40 steps)",font=font(36,True),fill="#0B1E3F",anchor="ma")
    left,top,right,bottom=160,150,1400,710
    d.line((left,bottom,right,bottom),fill="#334E73",width=3); d.line((left,top,left,bottom),fill="#334E73",width=3)
    for pct in range(0,101,20):
        y=bottom-(bottom-top)*pct/100; d.line((left,y,right,y),fill="#E3E9F2",width=2); d.text((left-25,y),str(pct),font=font(19),fill="#5B6B82",anchor="rm")
    group=(right-left)/len(rows)
    for i,row in enumerate(rows):
        val=float(row["mean_detection_percent"]); x=left+group*(i+.5); w=170; y=bottom-(bottom-top)*val/100
        d.rounded_rectangle((x-w/2,y,x+w/2,bottom),radius=14,fill="#1BAA71")
        d.text((x,y-18),f"{val:.0f}%",font=font(25,True),fill="#08724A",anchor="ms")
        d.text((x,bottom+32),f"Injection rate {float(row['clone_rate'])*100:.0f}%",font=font(21,True),fill="#334E73",anchor="ma")
        d.text((x,bottom+66),f"mean counterfeit scans {row['mean_counterfeit_packages_scanned']}",font=font(17),fill="#5B6B82",anchor="ma")
    d.text((90,430),"Detected risky\nserials (%)",font=font(21,True),fill="#334E73",anchor="mm")
    d.text((750,825),"Simulation outcome only; not diagnostic or real-world accuracy",font=font(21,True),fill="#A15C00",anchor="ma")
    im.save(ASSETS/"mesa-results.png")

def dataset_audit():
    im=Image.new("RGB",(1500,850),"white"); d=ImageDraw.Draw(im)
    d.text((750,42),"Audit of the excluded image-classification dataset",font=font(36,True),fill="#0B1E3F",anchor="ma")
    vals=[("Fake files",809,240,"unique"),("Real files",1415,406,"unique")]
    for i,(label,total,unique,_) in enumerate(vals):
        x=250+i*650
        d.text((x+210,150),label,font=font(27,True),fill="#334E73",anchor="ma")
        d.rounded_rectangle((x,210,x+180,680),radius=16,fill="#9EC5FF")
        uh=470*unique/total
        d.rounded_rectangle((x+250,680-uh,x+430,680),radius=16,fill="#1BAA71")
        d.text((x+90,700),str(total),font=font(26,True),fill="#315B96",anchor="ma")
        d.text((x+340,700),str(unique),font=font(26,True),fill="#08724A",anchor="ma")
        d.text((x+90,740),"files",font=font(18),fill="#5B6B82",anchor="ma")
        d.text((x+340,740),"unique hashes",font=font(18),fill="#5B6B82",anchor="ma")
    d.text((750,805),"All 453 validation and all 449 test images were also present in training",font=font(22,True),fill="#B42318",anchor="ma")
    im.save(ASSETS/"dataset-audit.png")

if __name__=="__main__":
    architecture(); agents(); mesa_chart(); dataset_audit()
    print("Created report figures")
