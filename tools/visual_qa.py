#!/usr/bin/env python3
"""Aligned OpenCV regression. Does not score 'photorealism'.
Mappings cannot be resized, warped, recentered or re-exposed to improve a score."""
import argparse,json,sys
from pathlib import Path
import cv2 as cv
import numpy as np
def main():
 ap=argparse.ArgumentParser();ap.add_argument("baseline",type=Path);ap.add_argument("candidate",type=Path);ap.add_argument("out",type=Path);ap.add_argument("--split",choices=["dev","holdout","all"],default="dev");a=ap.parse_args();a.out.mkdir(parents=True,exist_ok=True)
 left=json.loads((a.baseline/"manifest.json").read_text());right=json.loads((a.candidate/"manifest.json").read_text())
 if left["protocol"]!=right["protocol"]:raise SystemExit("Capture camera/light/resolution protocol mismatch; refusing comparison.")
 panel=[];report={"split":a.split,"baseline":left["label"],"candidate":right["label"],"note":"IoU measures the visible ID silhouette only. Pixel differences locate change, not artistic quality.","views":[]}
 def tile(x,tag,width=252):
  h=round(x.shape[0]*width/x.shape[1]);img=cv.resize(x,(width,h),interpolation=cv.INTER_AREA);border=cv.copyMakeBorder(img,23,0,0,0,cv.BORDER_CONSTANT,value=(36,35,31));cv.putText(border,tag,(7,16),cv.FONT_HERSHEY_SIMPLEX,.42,(232,230,214),1,cv.LINE_AA);return border
 for s in left["views"]:
  if a.split!="all" and s["split"]!=a.split:continue
  name=s["id"];r=next((x for x in right["views"] if x["id"]==name),None)
  if r!=s:raise SystemExit("Per-view camera/light mismatch or missing view: "+name)
  def read(base,suffix,mode):
   p=base/(name+suffix);im=cv.imread(str(p),mode)
   if im is None:raise SystemExit("Unusable image: "+str(p))
   return im
  A=read(a.baseline,".png",cv.IMREAD_COLOR);B=read(a.candidate,".png",cv.IMREAD_COLOR)
  M=read(a.baseline,".mask.png",cv.IMREAD_GRAYSCALE)>127;N=read(a.candidate,".mask.png",cv.IMREAD_GRAYSCALE)>127
  if A.shape!=B.shape or M.shape!=N.shape or M.shape!=A.shape[:2]:raise SystemExit("Resolution mismatch: "+name)
  both=M&N;union=M|N;inter=int(both.sum());tot=int(union.sum());iou=inter/tot if tot else None
  raw=cv.absdiff(A,B);delta=raw.mean(2);heat=cv.applyColorMap(np.uint8(np.minimum(delta*4.,255)),cv.COLORMAP_INFERNO)
  overlap=np.zeros_like(A);overlap[M&~N]=(255,100,40);overlap[N&~M]=(25,95,255);overlap[both]=(220,220,216)
  ys,xs=np.where(union);rois=[]
  if xs.size:
   pad=max(5,round(min(A.shape[:2])*.035));x0=max(0,int(xs.min())-pad);y0=max(0,int(ys.min())-pad);x1=min(A.shape[1],int(xs.max())+1+pad);y1=min(A.shape[0],int(ys.max())+1+pad);rois.append((x0,y0,x1-x0,y1-y0,"target"))
  hot=np.uint8(delta>12)*255;n,_,stats,_=cv.connectedComponentsWithStats(cv.morphologyEx(hot,cv.MORPH_CLOSE,np.ones((5,5),np.uint8)))
  for i,st in enumerate(sorted(stats[1:],key=lambda v:int(v[4]),reverse=True)[:2]):
   if st[4]>18:rois.append((*map(int,st[:4]),"change"+str(i+1)))
  cv.imwrite(str(a.out/(name+"-heat.png")),heat);cv.imwrite(str(a.out/(name+"-mask-overlap.png")),overlap)
  for x,y,w,h,key in rois:
   if w>0 and h>0:
    crops=[cv.resize(z[y:y+h,x:x+w],(320,max(1,round(h*320/w))),interpolation=cv.INTER_LINEAR) for z in (A,B,heat)]
    cv.imwrite(str(a.out/(name+"-zoom-"+key+".jpg")),np.hstack(crops),[cv.IMWRITE_JPEG_QUALITY,88])
  panel.append(np.hstack([tile(A,name+" / reference"),tile(B,"candidate"),tile(heat,"pixel delta (4x)"),tile(overlap,"ID mask overlap")]))
  report["views"].append({"id":name,"object":s["object"],"silhouette_iou":iou,"intersection_px":inter,"union_px":tot,"mean_abs_difference_0_255":round(float(delta.mean()),4),"p95_abs_difference":round(float(np.percentile(delta,95)),3),"changed_more_than_12_fraction":round(float((delta>12).mean()),5),"rois":rois,"mask_status":"ok" if tot>=16 else "missing-or-too-small"})
 if not panel:raise SystemExit("No matching captured scenarios.")
 cv.imwrite(str(a.out/"contact-sheet.jpg"),np.vstack(panel),[cv.IMWRITE_JPEG_QUALITY,86]);(a.out/"report.json").write_text(json.dumps(report,indent=2));print(json.dumps(report,ensure_ascii=False,indent=2))
if __name__=="__main__":main()
