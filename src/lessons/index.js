import fractions from "./fractions.js";
import pluriel from "./pluriel.js";

/** Toutes les leçons disponibles. Pour en ajouter une : créer un fichier et l'ajouter ici. */
export const LESSONS = { fractions, pluriel };

export const getLesson = (id) => LESSONS[id] || fractions;
