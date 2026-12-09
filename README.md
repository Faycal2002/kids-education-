# Lumo — une maîtresse virtuelle pour les enfants

Lumi, la maîtresse animée, fait la leçon à voix haute, **écoute l'enfant** (il peut lui répondre et lui poser des questions), l'encourage quand il décroche, **explique au tableau** quand il ne comprend pas, et fait **un bilan aux parents** à la fin.

## Démarrer

**Windows : double-cliquez sur `Lancer-Lumo.bat`.**
La première fois, l'installation prend une minute. Ensuite, le navigateur s'ouvre tout seul.

Ou dans un terminal :

```bash
npm install   # une seule fois
npm start     # ouvre http://localhost:5173
```

Prérequis : [Node.js](https://nodejs.org) 22 ou plus, et **Chrome ou Edge** (pour le micro).

### Questions libres (facultatif)

Pour que Lumi réponde aux questions hors leçon (« pourquoi on coupe en parts égales ? »), copiez `.env.example` en `.env` et mettez-y votre clé Anthropic. Vous pouvez aussi lancer `ant auth login` : dans ce cas, pas besoin de clé.
Sans clé, tout le reste fonctionne : les leçons, le micro, la caméra et le bilan.

## Ce que fait Lumi

| | |
|---|---|
| 🗣️ **Parle** | Elle lit la leçon à voix haute, en phrases courtes, avec les lèvres qui bougent. |
| 🎤 **Écoute** | L'enfant répond à voix haute (« un demi », « je n'ai pas compris », « répète »…) ou pose une question. |
| ✍️ **Explique au tableau** | Si l'enfant se trompe deux fois, hésite, a l'air perplexe ou le demande. Il peut écrire sur le tableau. |
| 👀 **Surveille l'attention** | Elle remarque quand l'enfant regarde ailleurs, s'en va ou fatigue, et réagit gentiment (remarque, pause). |
| 🙂 **Reconnaît l'enfant** | Elle apprend son visage au premier cours et lui dit bonjour par son prénom ensuite. |
| 📊 **Bilan parent** | Courbe de concentration, notions acquises ou à revoir, questions posées, conseils, historique. |

## Organisation du projet

```
├── Lancer-Lumo.bat          Démarrage en double-clic (Windows)
├── index.html               Page (tableau de bord)
├── server/                  API de la maîtresse (garde la clé IA côté serveur)
│   ├── tutor-api.js         POST /api/chat → Claude
│   ├── prompt.js            Consignes de la maîtresse
│   └── index.js             Serveur de production (npm run serve)
├── scripts/copy-models.mjs  Copie les modèles de vision dans public/models
└── src/
    ├── main.js              Point d'entrée
    ├── core/                Stockage local, utilitaires
    ├── dashboard/           Tableau de bord, accueil du parent
    ├── classroom/           Déroulé de la leçon, attention, séance
    ├── teacher/             Avatar animé, voix, écoute, compréhension
    ├── board/               Tableau animé
    ├── vision/              Caméra et analyse du visage
    ├── lessons/             Les leçons (voir src/lessons/README.md pour en écrire)
    ├── report/              Bilan parent et graphiques
    └── styles/              CSS par partie de l'application
```

## Vie privée

- La caméra est analysée **sur l'appareil** : aucune image n'est envoyée ni enregistrée.
- Les séances, réglages et l'empreinte du visage restent dans **le navigateur** (localStorage).
- Le micro passe par la reconnaissance vocale du navigateur (service Google pour Chrome, Microsoft pour Edge).
- Les questions libres envoient **seulement le texte** à Claude (Anthropic), sans nom ni image.
- Chaque fonction peut être coupée, et tout peut être effacé, depuis l'**Espace parent**.

Les données d'un enfant sont protégées par la loi (RGPD). Avant une diffusion publique, prévoyez une politique de confidentialité et le consentement des parents. L'application le demande déjà au premier lancement.
