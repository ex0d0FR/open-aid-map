# Data policy · Politique des données

## What the map lists
- Organisations (associations, churches, charities) and public services that help people.
- Aggregated, public statistics (poverty rates, counts) with their source and year.
- Local needs described in general terms ("no food relay in July–August").

## What the map never lists
- **Private individuals**: no names, phone numbers, addresses or photos of people who receive or ask for help.
- **Where people sleep rough**: no points, streets or descriptions that could locate them. The contribution system withholds such text from public issues.
- Services reserved to members of a faith or conditioned on religious participation. A church-run service is listed only if it is open to everyone.

## Contributions
- The form collects no personal data about the contributor: no name, no email, no account. The Worker does not store IP addresses (rate limiting uses a short-lived hash).
- Social security, bank and card numbers block a submission. Mobile numbers and email addresses are masked in the public GitHub issue and flagged for a maintainer.
- An AI model reviews submissions through Cloudflare AI Gateway. Contribution reviews are never cached. Keep gateway logging minimal (see docs/DEPLOY.md) and use a model with zero data retention (the default, Gemma 4 on Workers AI, has it).
- A person reviews every contribution before it is published. Records show their source and the date they were last checked.

## Ask the map
- Questions are sent to the model with the relevant records from `data/` only. Identical questions are cached by AI Gateway for 24 hours to save cost; don't put personal details in a question.

## Corrections and removal
Anyone can ask for a record to be corrected or removed through the site's form, a GitHub issue, or by contacting the maintainers. Organisations can ask to be removed at any time.

*En bref : uniquement des organisations et des services publics, jamais de personnes privées ni l'emplacement de personnes à la rue ; le formulaire ne collecte aucune donnée personnelle ; une personne relit tout avant publication.*
