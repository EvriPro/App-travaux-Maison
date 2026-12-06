"""Construit test/index.html : la version en cours d'essai, publiée à part (…/App-travaux-Maison/test/),
toujours branchée sur la base de test. La prod (…/App-travaux-Maison/) n'est pas touchée."""
import os,sys
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src=open(sys.argv[1] if len(sys.argv)>1 else os.path.join(R,'index.html'),encoding='utf-8').read()
src=src.replace('href="manifest.webmanifest"','href="../manifest.webmanifest"').replace('href="icons/','href="../icons/')
src=src.replace("navigator.serviceWorker.register('sw.js')","Promise.reject()")  # pas de copie hors ligne pour la version d'essai
src=src.replace('<title>','<title>[TEST] ',1)
os.makedirs(os.path.join(R,'test'),exist_ok=True)
open(os.path.join(R,'test','index.html'),'w',encoding='utf-8').write(src)
print('test/index.html écrit')
