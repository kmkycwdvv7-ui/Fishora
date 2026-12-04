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

## V2.5 — Stations météo

Dans **Prévisions** et **Terrain**, ouvre les stations autour du secteur réellement sélectionné. Les numéros du radar représentent de vraies stations METAR ; le point vert est le lieu de pêche. Le radar reste disponible hors connexion, sans fond de carte ni trafic géographique. Le lien cartographique ouvre la station publique, jamais les coordonnées du lieu privé. Les favoris et les derniers relevés restent sur l’appareil.

Le catalogue public NOAA/AWC, mis en forme avec `Test/generate-station-index.py`, est livré avec l’application. Relevés météo via [Datamask](https://www.datamask.org/api-docs) et NOAA NWS ; seules les références publiques ICAO sont demandées au service. Réseau principalement aéroportuaire, disponibilité variable : aucun relevé n’est estimé pour une station qui ne transmet pas. La pression QNH en station et la courbe modélisée Open-Meteo au lieu choisi sont séparées. La courbe peut être parcourue heure par heure.

Le moteur Fishora est un moteur de règles qui s’exécute sur l’appareil, y compris sans réseau. Il croise milieu, observations, inventaire et données météo valides. Une alerte observée récemment à moins de 30 km est un motif de prudence, jamais un brevet de sécurité, et aucun relevé ne bonifie un score de pêche. Les valeurs anciennes sont datées et écartées des conseils. Pas d’IA générative ni de diagnostic photo automatisé. Le niveau marin modélisé ne remplace ni tables officielles ni bulletins de vigilance.

Contrôles supplémentaires : `node --test Test/station.test.cjs`. Retour V2.4 : annuler le commit de livraison sur `main` pour retrouver `9fb4ce349477fb822aa4c17bb6d70ad79d449a2f`, puis vérifier GitHub Pages à la même adresse. Le schéma de stockage principal est inchangé ; les favoris météo seront de nouveau visibles en V2.5.

## V2.6 · Carte et préparation

- Prévisions / Terrain : carte OpenStreetMap interactive et liste accessible
  des 18 stations les plus proches dans les 120 km, avec distance à vol d’oiseau.
  L’Atlas, les prévisions, le carnet et les inventaires restent accessibles.
- Catalogue : l’index NOAA/AWC reste complété par 849 stations AEMET,
  le port municipal de Marbella et 822 balises météo marines/côtières NDBC.
  Les nouvelles balises ouvrent la source officielle ; disponibilité et fraîcheur
  varient. Les METAR restent lisibles dans Fishora. Aucune mesure n’est inventée.
- Terrain / Préparer ma sortie : aide au sac Vacances ou Pêche intensive.
  Les rappels par milieu, accès, conditions utilisables et inventaire déclaré
  sont distincts des autorisations, des bulletins et des marées à vérifier.
  Les cases et les distances restent accessibles hors ligne ; la carte en ligne
  et les sources externes ne sont pas téléchargées. Fond de carte optionnel
  pour un spot privé. Stockage utilisateur `fishora_v2_data` inchangé.
- Sources de métadonnées station :
  [observations AEMET](https://www.aemet.es/es/eltiempo/observacion/ultimosdatos),
  [port municipal](https://puertodeportivo.marbella.es/),
  [registre NDBC](https://www.ndbc.noaa.gov/faq/activestations.shtml).
  Instantané du 4 décembre 2026 ; régénération documentée dans
  `Test/generate-local-stations.py`. Pas d’ajout de service payant.
- Retour arrière : revert du squash V2.6 vers le contenu stable du commit
  `6a25dfe349131b406b7ebec81095c210a580eedc`. Attendre le déploiement
  Pages puis rouvrir l’application en ligne, sans effacer les données du site.
