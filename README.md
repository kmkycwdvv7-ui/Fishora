# Fishora · Carnet de bord (V2.4)

Fishora est une application web de pêche à stockage local, installable et sans compte. La V2.4 réorganise l’interface, sans remplacer ses outils : **Préparer une sortie**, **Explorer un secteur** et **Pêcher sur place** donnent accès à la planification, à la carte, au mode terrain et aux repères de chaque sortie. Le menu garde à portée les prévisions, le guide des espèces et montages, les inventaires, le carnet et les captures, les statistiques, l’agenda, les listes et les sauvegardes. Une [notice Mode terrain](README_V2_3.md) décrit les sources et les limites des données.

## Production

Hébergement GitHub Pages existant, branche `main`, dossier racine. Conserver la même URL, les mêmes origines et la clé `fishora_v2_data` (schéma 2). Aucun serveur, abonnement ni changement de facturation. Les emplacements, photos, inventaires, sorties et sauvegardes ne sont pas inclus dans le dépôt.

Les fichiers V2.2 `app.js` et `styles.css` restent temporairement disponibles pour les onglets qui avaient déjà chargé cette version. Le nouvel index utilise ses propres fichiers pour éviter qu’un ancien onglet charge un mélange de versions. Le service worker active le nouveau cache après la fermeture des anciennes instances. Pour déclencher la mise à jour, rouvrir Fishora en ligne, puis si nécessaire fermer tous les onglets et l’application installée avant de la relancer. Ne pas effacer les données du site.

## Contrôles locaux

```sh
node --test Test/terrain.test.cjs
CHROMIUM=/chemin/vers/chromium node Test/terrain-browser.mjs
CHROMIUM=/chemin/vers/chromium node Test/upgrade-browser.mjs
FE_BROWSER=webkit node Test/terrain-browser.mjs
CHROMIUM=/chemin/vers/chromium python Test/test_v22.py
```

Les scénarios navigateur utilisent Playwright. Les fournisseurs de données sont simulés pour les tests ; le chargement, le cache et le mode hors connexion passent par un vrai service worker. Tester séparément la version en ligne et l’intégrité des fichiers en production.

## Retour arrière

Revenir en une opération au contenu du commit V2.2 `69379bac67ba269ce9a9c64d98de88e5bc42461d` (annuler le commit de livraison sur `main`, sans réécrire l’historique). Contrôler le nouveau déploiement Pages à la même adresse. Demander aux appareils déjà passés en V2.4 de rouvrir avec le réseau, puis de fermer toutes les instances et relancer, sans vider le stockage. La V2.2 ne voit pas les fiches terrain ajoutées par la V2.4 ; sauvegarder en V2.4 avant un retour arrière si possible et éviter les modifications dans V2.2 jusqu’au rétablissement de V2.4.
