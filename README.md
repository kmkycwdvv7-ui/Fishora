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

## V2.7 · Cap pêche

Cinq entrées constantes : **Sortie, Carte, Carnet, Matériel, Outils**. La fiche de sortie relie le lieu sélectionné, la météo modélisée et son graphique, les stations, les repères publics, des signalements naturalistes historiques et des conseils de technique. Mode terrain, planification et créneaux, atlas avancé, guide, agenda et listes, inventaire et transferts, chronomètre et suivi des sessions, photos, mesures et sauvegardes restent accessibles. Les anciennes URLs continuent à fonctionner ; la carte détaillée est sous « Atlas avancé ».

La saisie de phrases en français fonctionne avec un analyseur local (lieu, jour, milieu, technique et accès simples), sans IA générative ni envoi de la phrase entière. Seul le lieu à chercher est transmis au géocodeur. Spots, participants, notes et prises restent dans le stockage local. Les points propres à une session se retrouvent dans le carnet, qui filtre aussi les sorties historiques sans les modifier. Jusqu’à neuf fiches Cap pêche sont gardées explicitement hors ligne. Pas de stockage massif des tuiles, prévision hors ligne non actualisée. Les fournisseurs consultés utilisent les coordonnées de la destination ; pour les spots privés, la fiche demande l’accord avant de les transmettre ou de charger le fond de carte local.

Sources : prévision [Open-Meteo](https://open-meteo.com/en/docs) et [Open-Meteo Marine](https://open-meteo.com/en/docs/marine-weather-api), points ouverts [OpenStreetMap](https://www.openstreetmap.org/copyright), observations historiques iNaturalist et stations inchangées. Neuf repères approximatifs de plage autour de Marbella restent disponibles même sans Overpass ; ils proviennent des milieux de segments UTM 30N ETRS89 du [catalogue BOJA](https://www.juntadeandalucia.es/boja/2021/94/56), convertis en latitude/longitude. Ce ne sont ni des points d’accès validés ni des lieux autorisés à pêcher. La météo, les observations et l’application ne remplacent ni les règles, ni les alertes, ni les horaires de marée locaux.

Retour arrière : annuler le commit de fusion V2.7 sur `main` pour restaurer le contenu de `68d49fba9708c174be75ff87546aa547aa038929` (V2.6). Attendre GitHub Pages et vérifier les octets livrés. Garder la même adresse et ne pas vider le stockage. La V2.6 peut ouvrir le carnet et les inventaires V2.7 ; les nouvelles fiches et les participants sont masqués mais restent dans le stockage.

## V2.8 · Le compagnon de pêche

Même navigation et même stockage. Dans **Carte**, les boutons superposés donnent accès aux calques de repères, au GPS sur demande et au menu **Ajouter**. Une capture enregistrée depuis la carte peut rejoindre une sortie du carnet ou créer une sortie minimale ; le point de capture reste local. Les anciennes prises ne sont pas géolocalisées a posteriori. Le fond reste OpenStreetMap ; pas de fournisseur payant, pas de fausse couche satellite et pas de téléchargement de tuiles.

Dans **Sortie**, l’**Assistant pêche** donne des réponses locales sur les montages, le sac, les nœuds ou les conditions et renvoie à la fiche du lieu quand il faut consulter des données. Dans le guide, trois fiches de nœuds en quatre étapes et deux fiches de terrain restent lisibles hors ligne. Les illustrations originales sont décoratives ; les gestes sont décrits et les sources sont liées, sans reprendre les images de l’application de référence. L’assistant n’est pas un moteur d’IA générative.

Retour arrière : annuler le commit de fusion V2.8 sur `main` pour restaurer le contenu de `f6b69d76ab34cd740515cbbab500e1577ebdd91a`, attendre le déploiement Pages puis rouvrir connecté sans effacer le stockage. Les nouvelles captures restent dans les sorties V2.7 même si l’ancien affichage n’exploite pas leurs points.
