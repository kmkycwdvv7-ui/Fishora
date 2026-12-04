# Fishora V2.3 · Mode terrain

Cette version part de la V2.2 publiée sur GitHub Pages. Elle garde le même format de données locales, le même journal, les séjours, les créneaux, le matériel, les exports et les cartes existantes. Aucun compte, abonnement ou serveur applicatif supplémentaire.

## Trois situations, un même espace

- **Préparer ma sortie** : sélectionner un séjour ou une zone, vérifier le matériel par inventaire, consulter les fenêtres proposées, enregistrer une fiche à emporter.
- **Évaluer un endroit** : choisir par ville et pays, GPS ou spot enregistré ; chercher les lieux d’eau environnants ; sélectionner un repère pour l’évaluer ; consulter éventuellement les espèces rapportées dans le secteur.
- **Au bord de l’eau** : faire évoluer les conseils en fonction du milieu, de la technique, du matériel présent et de ce qu’on observe (courant, eau teintée ou montante, herbiers, accès exposé).

Une durée de validité prudente distingue les conditions récentes, les données en cache et les données expirées. Le mode terrain ne propose pas de créneau marin sans mesure modélisée de houle disponible pour ce créneau, ni de créneau en cas de signal défavorable. Les suggestions ne sont ni des prévisions de capture, ni des conseils de navigation, ni une validation réglementaire.

## Mode hors ligne

Ouvrir Fishora en ligne au moins une fois avec le service worker actif. Pour un endroit : actualiser la météo, rechercher au besoin des lieux d’eau et des espèces, puis **Préparer la fiche hors ligne → Enregistrer la fiche**. Elle contient les repères consultés et ton mémo local. Les données récentes en cache restent datées et ne se renouvellent pas sans réseau ; le guide et les inventaires restent utilisables. Il n’y a pas de téléchargement de cartes de fond ou d’itinéraires. Une recherche de ville inconnue et l’actualisation de la météo nécessitent une connexion. La disponibilité du GPS dépend de l’appareil.

Les données sont sur l’appareil et liées à l’adresse du site. Exporter une sauvegarde dans **Réglages et données** avant une mise à jour. Une prévisualisation sur une autre adresse ne verra pas les données de l’app actuelle. Pour les spots marqués privés, le mode terrain demande avant d’envoyer les coordonnées seules à un fournisseur ; le nom et les notes restent locaux.

## Mise à jour GitHub Pages

Conserver le dépôt, la branche et le chemin actuellement servis. Remplacer les fichiers présents à la racine par ceux de l’archive, sans changement de réglages GitHub Pages. Vérifier l’index, le service worker et l’installation sur le domaine existant. Si la PWA affiche l’ancienne interface après publication, fermer ses onglets et la rouvrir ; le nouveau service worker prend le relais quand l’ancienne session n’est plus ouverte. Ne pas supprimer l’app ou effacer les données pour forcer une mise à jour.

## Sources et limites

- [Open-Meteo](https://open-meteo.com/en/docs) et [modèle marin](https://open-meteo.com/en/docs/marine-weather-api). Le modèle ne remplace ni les bulletins officiels ni les tables de marées.
- OpenStreetMap / Overpass : géographie, pas de validation d’accès, de droits ou de pêche. [Politique des tuiles](https://operations.osmfoundation.org/policies/tiles/).
- iNaturalist : signalements historiques, parfois incomplets. Ils ne mesurent pas la présence actuelle ni l’abondance.
- France : [pêche en eau douce](https://www.service-public.gouv.fr/particuliers/vosdroits/F2117), [pêche en mer](https://www.service-public.gouv.fr/particuliers/vosdroits/F2118). Consulter également les règles locales de l’autorité compétente.
