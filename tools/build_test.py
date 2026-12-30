"""Construit test/ : la version en cours d'essai, publiée à part (…/App-travaux-Maison/test/),
toujours branchée sur la base de test. La prod (…/App-travaux-Maison/) n'est pas touchée.
test/ a son propre service worker et son propre manifeste : l'icône « [TEST] HomeSoon » ouvre la version d'essai."""
import os,sys,json
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import versions
if len(sys.argv)<=1:  # la prod d'abord : empreintes des fichiers de assets/ à jour dans index.html
    p=os.path.join(R,'index.html');h=open(p,encoding='utf-8').read();n=versions.a_jour(h)
    if n!=h:open(p,'w',encoding='utf-8').write(n);print('index.html : empreintes mises à jour')
src=open(sys.argv[1] if len(sys.argv)>1 else os.path.join(R,'index.html'),encoding='utf-8').read()
src=src.replace('href="icons/','href="../icons/').replace('src="assets/','src="../assets/').replace('href="assets/','href="../assets/')
src=src.replace('<title>','<title>[TEST] ',1).replace('content="HomeSoon">','content="[TEST] HomeSoon">')
os.makedirs(os.path.join(R,'test'),exist_ok=True)
open(os.path.join(R,'test','index.html'),'w',encoding='utf-8').write(src)
m=json.load(open(os.path.join(R,'manifest.webmanifest'),encoding='utf-8'))
m.update(name='[TEST] HomeSoon',short_name='TEST HomeSoon')
for i in m['icons']:i['src']='../'+i['src']
# Version d'essai seulement (DVPDF_ON) : « Partager » un PDF ou une photo vers HomeSoon depuis un mail (sw.js, devis-pdf.js).
# Pour la prod : mettre ce bloc dans manifest.webmanifest, et une nouvelle version de l'app Android.
m['share_target']={'action':'./partage','method':'POST','enctype':'multipart/form-data','params':{'files':[{'name':'fichiers','accept':['application/pdf','.pdf','image/*']}]}}
json.dump(m,open(os.path.join(R,'test','manifest.webmanifest'),'w',encoding='utf-8'),ensure_ascii=False,indent=2)
open(os.path.join(R,'test','sw.js'),'w',encoding='utf-8').write(open(os.path.join(R,'sw.js'),encoding='utf-8').read())
print('test/ écrit (index.html, manifest.webmanifest, sw.js)')
