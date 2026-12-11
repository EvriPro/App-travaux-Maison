"""Numéros de version des fichiers de HomeSoon (assets/app.css, assets/js/*.js) dans index.html.
Chaque adresse porte une empreinte de son contenu : assets/js/calculs.js?v=1a2b3c4d.
Le téléphone garde ces fichiers en copie et ne les retélécharge que quand l'empreinte change :
HomeSoon s'ouvre plus vite, et une modification arrive quand même tout de suite.

  python3 tools/versions.py              met les empreintes à jour (à lancer après chaque modification de assets/)
  python3 tools/versions.py --verifier   ne change rien, dit si une empreinte est périmée (sortie 1 si oui)
tools/build_test.py le lance tout seul ; les tests vérifient qu'aucune empreinte n'est oubliée.
La bibliothèque Supabase (assets/vendor/) n'en a pas besoin : son numéro est déjà dans son nom."""
import hashlib,os,re,sys
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MOTIF=re.compile(r'((?:src|href)=")(assets/(?!vendor/)[^"?]+)(?:\?v=[0-9a-f]*)?(")')
def empreinte(chemin):return hashlib.sha256(open(os.path.join(R,chemin),'rb').read()).hexdigest()[:10]
def a_jour(html):return MOTIF.sub(lambda m:f'{m.group(1)}{m.group(2)}?v={empreinte(m.group(2))}{m.group(3)}',html)
if __name__=='__main__':
    p=os.path.join(R,'index.html');html=open(p,encoding='utf-8').read();neuf=a_jour(html)
    if '--verifier' in sys.argv:
        if neuf!=html:sys.exit('empreintes périmées dans index.html : lancer python3 tools/versions.py')
        print('empreintes à jour')
    else:
        open(p,'w',encoding='utf-8').write(neuf)
        print('empreintes à jour' if neuf==html else 'index.html : empreintes mises à jour')
