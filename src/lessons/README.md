# Écrire une leçon

Une leçon est un fichier dans ce dossier, ajouté dans `index.js`.

```js
export default {
  id: "fractions",           // identifiant unique
  subject: "Maths",
  title: "Les fractions",
  emoji: "🍕",
  intro: "Phrase d'accueil de la maîtresse.",
  steps: [ /* étapes */ ],
};
```

## Étapes

**Explication** : la maîtresse parle et dessine au tableau.

```js
{ type: "explain", concept: "moitie", title: "Couper en 2", board: [ /* tableau */ ] }
```

**Question** : l'enfant répond en touchant un bouton ou à voix haute.

```js
{
  type: "question",
  concept: "moitie",                 // regroupe les résultats dans le bilan parent
  label: "Reconnaître un demi",      // nom affiché aux parents
  prompt: "Quelle fraction est coloriée ?",
  say: "…",                          // facultatif : ce que la maîtresse dit (sinon le prompt)
  visual: [ /* dessin fixe */ ],
  answers: [{ text: "1/2", spoken: ["un demi", "la moitie"] }, …],  // spoken : sans accents
  correct: 0,
  hint: "Indice après une première erreur.",
  praise: "Bravo !",
  board: [ /* explication au tableau si l'enfant ne comprend pas */ ],
}
```

## Tableau

| Élément | Exemple |
|---|---|
| La maîtresse parle | `{ say: "Regarde cette pizza." }` |
| Petite question orale | `{ ask: "Combien de parts ?", options: [{ text: "2", spoken: ["deux"] }], correct: 0, yes: "Oui !", no: "Regarde bien…" }` |
| Titre | `{ op: "title", text: "Un demi" }` |
| Texte | `{ op: "text", x, y, text, size, color, align }` |
| Pizza en parts | `{ op: "pie", x, y, r, parts: 4, shade: 1, color: "accent2" }` |
| Fraction | `{ op: "frac", x, y, n: "1", d: "2", size }` |
| Mot en couleurs | `{ op: "word", x, y, size, parts: [["des chat", "main"], ["s", "accent2"]] }` |
| Flèche | `{ op: "arrow", x1, y1, x2, y2 }` |
| Entourer | `{ op: "circle", x, y, rx, ry }` |

Le tableau mesure 800 × 450. Couleurs : `main`, `accent`, `accent2`.
Un élément dessiné au même endroit (ou avec le même `id`) remplace le précédent.

Conseils : phrases de moins de 10 mots, une idée à la fois, des objets du quotidien.
