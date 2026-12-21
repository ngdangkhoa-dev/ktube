#!/usr/bin/env python3
"""Ktube performance trailer: real app screenshots + labelled numbers.
Measured = this VM benchmark (docs/PERF-BENCHMARK.md); public = third-party
YouTube audit; estimated = same official player, so playback ~equal.
No ad-bypass claim. Renders 1920x1080/30fps via PIL frames + ffmpeg.
"""
import math, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, "docs")
W, H, FPS, DUR = 1920, 1080, 30, 21
BG=(11,14,18); PANEL=(21,26,33); INK=(242,245,247); MUT=(154,167,180)
RED=(230,33,23); CYAN=(32,188,202); CORAL=(255,90,78)
FB="/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FR="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
def font(size,bold=True): return ImageFont.truetype(FB if bold else FR,size)
def clamp(x): return max(0,min(1,x))
def ease(x): x=clamp(x); return 1-(1-x)**3
def lerp(a,b,t): return a+(b-a)*t

shots={}
for name in ["home","smart","settings","import","watch"]:
    p=os.path.join(DOCS,f"screenshot-{name}.png")
    if os.path.exists(p): shots[name]=Image.open(p).convert("RGB")

def rounded(img,box,r,fill=None,outline=None,width=1):
    ImageDraw.Draw(img).rounded_rectangle(box,radius=r,fill=fill,outline=outline,width=width)
def text(d,xy,s,size=42,color=INK,bold=True,anchor="la"):
    d.text(xy,s,font=font(size,bold),fill=color,anchor=anchor)
def wrap(d,s,size,maxw,bold=False):
    words=s.split(); lines=[]; cur=""
    for w in words:
        t=(cur+" "+w).strip()
        if d.textlength(t,font=font(size,bold))<=maxw: cur=t
        else: lines.append(cur);cur=w
    if cur:lines.append(cur)
    return lines
def paste_cover(base,img,box,zoom=1.0):
    x0,y0,x1,y1=box; tw,th=x1-x0,y1-y0
    scale=max(tw/img.width,th/img.height)*zoom
    im=img.resize((int(img.width*scale),int(img.height*scale)),Image.LANCZOS)
    left=(im.width-tw)//2; top=max(0,(im.height-th)//3)
    base.paste(im.crop((left,top,left+tw,top+th)),(x0,y0))
def badge(d,x,y,label,color):
    w=d.textlength(label,font=font(24))+34
    d.rounded_rectangle((x,y,x+w,y+42),21,fill=color)
    d.text((x+w/2,y+21),label,font=font(24),fill=(255,255,255),anchor="mm")
    return w
def bar(d,x,y,w,label,value,frac,color,sub):
    text(d,(x,y),label,30,MUT,False)
    text(d,(x+w,y),value,34,INK,True,"ra")
    d.rounded_rectangle((x,y+48,x+w,y+78),15,fill=(42,50,60))
    d.rounded_rectangle((x,y+48,x+max(30,w*frac),y+78),15,fill=color)
    text(d,(x,y+92),sub,24,MUT,False)
def scene_base(t):
    img=Image.new("RGB",(W,H),BG); d=ImageDraw.Draw(img)
    for i in range(90):
        x=(i*173+int(t*18))%W; y=(i*97)%H
        d.ellipse((x,y,x+3,y+3),fill=(35,48,58))
    d.ellipse((-260,-320,560,500),fill=(42,18,20))
    d.ellipse((1450,650,2250,1450),fill=(8,42,48))
    return img,d
def header(d,kicker,title,sub=None):
    badge(d,110,82,kicker,RED)
    text(d,(110,155),title,72)
    if sub:
        for i,line in enumerate(wrap(d,sub,34,1500)):
            text(d,(110,250+i*46),line,34,MUT,False)

def frame(t):
    img,d=scene_base(t)
    if t<3.2:
        p=ease(t/1.1)
        # logo capsule
        x=int(lerp(-260,110,p))
        d.rounded_rectangle((x,110,x+210,240),42,fill=RED)
        d.polygon([(x+82,145),(x+82,205),(x+140,175)],fill=(255,255,255))
        text(d,(x+245,128),"Ktube",92)
        text(d,(112,285),"YouTube quen thuộc.",64)
        text(d,(112,365),"Vỏ app nhẹ hơn nhiều.",64,CYAN)
        text(d,(112,470),"Rust local · dữ liệu trên máy bạn",34,MUT,False)
        text(d,(112,520),"player chính thức của YouTube",34,MUT,False)
        if "home" in shots:
            box=(980,300,1830,980)
            rounded(img,(box[0]-8,box[1]-8,box[2]+8,box[3]+8),28,fill=PANEL)
            paste_cover(img,shots["home"],box,1+0.04*ease(t/3.2))
    elif t<7:
        p=ease((t-3.2)/1.2)
        header(d,"MEASURED + PUBLIC","Shell app: 40,8 KB gzip","Ktube đo thật trên VM. YouTube home đầy đủ là số audit công khai, điều kiện máy/mạng khác nhau.")
        bar(d,150,430,1500,"Ktube shell HTML+CSS+JS","40,8 KB",0.05+0.07*p,CYAN,"measured · gzip trên dây")
        bar(d,150,650,1500,"YouTube home đầy đủ","~3,5 MB",p,RED,"public · ~151 request trong audit")
        text(d,(150,900),"Nhẹ ở phần vỏ và feed — không phải phép màu ở khâu phát video.",34,INK,False)
    elif t<10.6:
        p=ease((t-7)/1.1)
        header(d,"MEASURED","Khởi động local gần như tức thì","Server Rust sẵn sàng trước khi bạn kịp chớp mắt. Số YouTube là thời gian tải HTML đo bằng curl, không cùng một phép đo.")
        cards=[("3,44 ms","startup median\nKtube · measured"),("618 KB","binary Rust\nmột file · measured"),("2,65 MB","RAM server\nmeasured")]
        for i,(big,small) in enumerate(cards):
            x=120+i*590; y=int(430+40*(1-p))
            rounded(img,(x,y,x+520,y+330),28,fill=PANEL,outline=(48,58,70),width=2)
            text(d,(x+42,y+52),big,72,CYAN if i!=1 else CORAL)
            for j,line in enumerate(small.split("\n")):
                text(d,(x+42,y+165+j*44),line,32,MUT,False)
        text(d,(120,900),"YouTube HTML home: 907 KB · total 1,15 s (curl, measured 21/12).",32,MUT,False)
    elif t<14.2:
        p=ease((t-10.6)/1.1)
        header(d,"MEASURED · CACHE LOCAL","Lần hai: cache trả lời trong ~1 ms","Thumbnail, RSS kênh và oEmbed nằm trên máy bạn, có hạn mức và nút xoá rõ ràng.")
        rows=[("Thumbnail warm","0,90 ms"),("RSS feed warm","1,06 ms"),("oEmbed warm","0,87 ms")]
        for i,(label,val) in enumerate(rows):
            y=430+i*150
            rounded(img,(130,y,1790,y+112),24,fill=PANEL)
            text(d,(175,y+34),label,38)
            text(d,(1745,y+30),val,48,CYAN,True,"ra")
            d.rounded_rectangle((175,y+88,175+int(1450*p),y+96),4,fill=RED)
    elif t<17.6:
        header(d,"FEATURE LOCAL","Không chỉ nhẹ. Còn là bàn làm việc.","Đề xuất local có lý do, nhập đăng ký một chạm, API wizard, metadata offline.")
        names=["smart","import","settings"]
        labels=["Dành cho bạn","Nhập một chạm","Cache + API wizard"]
        for i,name in enumerate(names):
            x=90+i*610; y=410
            rounded(img,(x,y,x+560,y+470),26,fill=PANEL)
            if name in shots: paste_cover(img,shots[name],(x+14,y+14,x+546,y+390))
            text(d,(x+28,y+408),labels[i],34)
    else:
        header(d,"ESTIMATED · NÓI THẲNG","Bấm play: hai bên gần như bằng nhau","Ktube dùng player chính thức của YouTube. Quảng cáo/Premium theo tài khoản của bạn; không bypass, không giả Premium.")
        if "watch" in shots:
            box=(110,430,1120,980); paste_cover(img,shots["watch"],box)
            rounded(img,(box[0],box[1],box[2],box[3]),24,outline=(60,70,84),width=3)
        rounded(img,(1190,430,1810,980),28,fill=PANEL)
        text(d,(1240,485),"Ktube nhanh hơn ở:",40)
        for i,s in enumerate(["mở app","feed + thumbnail","tìm kiếm local","dữ liệu của bạn"]):
            text(d,(1240,565+i*72),"✓  "+s,36,CYAN,False)
        text(d,(1240,875),"Không nhanh hơn stream.",36,CORAL)
    # progress
    d.rounded_rectangle((0,H-10,W,H),0,fill=(45,52,62))
    d.rounded_rectangle((0,H-10,int(W*t/DUR),H),0,fill=RED)
    return img

def main():
    out=os.path.join(DOCS,"ktube-perf-trailer.mp4")
    poster=os.path.join(DOCS,"ktube-perf-trailer-poster.png")
    frame(1.8).save(poster)
    cmd=["ffmpeg","-y","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}",
         "-r",str(FPS),"-i","-",
         "-f","lavfi","-i","sine=frequency=196:duration=21",
         "-f","lavfi","-i","sine=frequency=294:duration=21",
         "-filter_complex","[1:a][2:a]amix=inputs=2,volume=0.035,afade=t=in:st=0:d=1,afade=t=out:st=19:d=2[a]",
         "-map","0:v","-map","[a]","-c:v","libx264","-pix_fmt","yuv420p",
         "-crf","18","-preset","medium","-c:a","aac","-shortest",out]
    proc=subprocess.Popen(cmd,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    for i in range(FPS*DUR):
        proc.stdin.write(frame(i/FPS).tobytes())
    proc.stdin.close(); proc.wait()
    print(out, os.path.getsize(out))
    if proc.returncode: sys.exit(proc.returncode)
if __name__=="__main__": main()
