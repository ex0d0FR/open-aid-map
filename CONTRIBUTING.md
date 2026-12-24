# Contribuer · Contributing

*English below.*

## En français

Merci ! Il y a trois façons de contribuer, de la plus simple à la plus technique.

1. **Le formulaire de la carte** (page *Contribuer*) — aucun compte. Une IA vérifie que la fiche est complète et la traduit, puis une personne la relit avant publication.
2. **Une « issue » GitHub** — choisissez *Ajouter une structure*, *Corriger une information* ou *Signaler un besoin local*.
3. **Une modification directe des données** (pull request) — pour qui est à l'aise avec GitHub.

### Modifier les données

Tout est dans `data/`, en JSON. Les textes sont en trois langues : `{"fr": "…", "en": "…", "es": "…"}`. Si vous ne parlez qu'une langue, écrivez-la dans les trois champs et signalez-le dans la pull request : quelqu'un traduira.

Ajouter une structure dans `data/directory.json` :

```json
{
  "id": "champigny-sur-marne-epicerie-solidaire-du-plateau",
  "scope": "commune",
  "commune": "Champigny-sur-Marne",
  "type": "association",
  "name": "Épicerie solidaire du Plateau",
  "address": "3 rue …",
  "website": "https://…",
  "description": { "fr": "Épicerie solidaire, mercredi 10 h–12 h, sur orientation du CCAS.", "en": "…", "es": "…" },
  "checked": { "date": "2027-01-15", "how": "phone" }
}
```

- `scope` : `commune` (une ville), `department` (tout un département, avec `"dept": "94"`) ou `everywhere`.
- `type` : `association` ou `public_service`.
- `checked` : la date de la dernière vérification et comment (`phone`, `visit`, `web`, `organisation`). **Pas de fiche sans source.**
- La ville doit exister dans `data/communes.json` (sinon ajoutez-la, avec son code officiel `insee` et sa position).

Puis :

```bash
npm install
npm run validate   # dit précisément ce qui ne va pas, fichier et champ
npm test
npm run build      # met à jour site/data et dist — à committer aussi
```

### Relire une contribution (mainteneurs)

Chaque issue ouverte par le formulaire contient les vérifications automatiques et une fiche JSON proposée. Avant de fusionner : appeler la structure ou vérifier sa source officielle, remplir `checked`, vérifier qu'aucune donnée personnelle n'apparaît, lancer `npm run validate`. Les issues marquées `needs-care` contiennent un signalement (numéro de mobile, possible localisation de personnes à la rue, condition religieuse…) : traitez-les avec soin, et par un canal privé si nécessaire.

### Vérifier régulièrement

Chaque trimestre, une équipe de bénévoles rappelle les structures dont la date `checked` a plus de six mois. `npm run validate` affiche la liste.

## In English

Thank you! Three ways to contribute, from simplest to most technical:

1. **The map's form** (the *Contribute* page) — no account needed. An AI checks the record is complete and translates it, then a person reviews it before it's published.
2. **A GitHub issue** — pick *Add an organisation*, *Correct a record* or *Report a local need*.
3. **Edit the data directly** (pull request).

Everything lives in `data/` as JSON, with texts in three languages (`fr`, `en`, `es`). If you only speak one, write it in all three fields and say so in the pull request. Every directory record needs a `checked` date and method. Run `npm run validate`, `npm test` and `npm run build` before opening the pull request, and commit `site/data` and `dist` too. CI runs the same checks.

Maintainers: each issue from the form carries the automatic checks and a proposed JSON record. Call the organisation or check an official source, fill in `checked`, make sure no personal data appears, then merge. Treat `needs-care` issues with care.

By contributing you agree that your data contributions are published under the Licence Ouverte 2.0 and your code under MIT, and that you follow the [code of conduct](CODE_OF_CONDUCT.md).
