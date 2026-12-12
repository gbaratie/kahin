# Règles pour les agents — kahin

QCM en temps réel : un animateur lance une session, les participants répondent depuis leur téléphone. Le README détaille installation et configuration.

## Architecture (dépendances vers l'intérieur)

- `packages/qcm-domain` : entités (`Quiz`, `Session`, `Answer`…) et interfaces de dépôts. Aucune dépendance technique.
- `packages/qcm-application` : use cases (lancer, rejoindre, répondre, noter). Ne connaît que les interfaces du domaine.
- `packages/qcm-infrastructure` : implémentations (mémoire, JSON, Postgres). `@kahin/qcm-infrastructure/node` pour ce qui utilise `fs` ou `pg`, jamais importé par le front.
- `apps/api` : Express ; `src/container.ts` choisit les implémentations (JSON en dev, Postgres en prod).
- `apps/front` : Next.js (Pages Router, export statique) publié sur GitHub Pages.

## Stockage

- Dev : fichiers JSON dans `apps/api/data/`.
- Prod (Render + Neon) : Postgres pour quiz, classes, notes ; sessions en mémoire sauvegardées dans Postgres (`PostgresBackedSessionRepository`) pour survivre à une veille.

## Commandes

- `npm ci`, puis `npm run build:api` ou `npm run build:front`.
- `npm test` et `npm run lint` : lancés par le workflow de déploiement, qui bloque la publication en cas d'échec.

## Règles

- Toute route qui modifie des données ou expose des données d'élèves passe par `requireAdminAuth`.
- Les noms d'élèves sont des données personnelles de mineurs : ne jamais les exposer sans authentification, ne jamais les mettre dans des fixtures réelles.
- Nouveau stockage = nouvelle implémentation d'une interface du domaine, branchée dans `container.ts`, avec un test.
- Jamais de secret dans le dépôt : `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_AUTH_SECRET`, `DATABASE_URL` sont dans les variables Render.
