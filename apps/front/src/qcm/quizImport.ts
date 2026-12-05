export const MAX_QUIZ_IMPORT_BYTES = 256 * 1024;

type ImportedQuestion = {
  label: string;
  choices: string[];
  correctChoiceIndex: number;
  timerSeconds?: number;
  playMode?: 'course' | 'discovery';
};

type QuizImport = {
  title: string;
  coefficient: number;
  questions: ImportedQuestion[];
};

function objectFields(
  value: unknown,
  allowed: string[],
  context: string
): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${context} : objet JSON attendu.`);
  }
  const record = value as Record<string, unknown>;
  if (Object.keys(record).some((key) => !allowed.includes(key))) {
    throw new Error(`${context} : champ non pris en charge par l’import.`);
  }
  return record;
}

function requiredText(value: unknown, context: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${context} : texte non vide attendu.`);
  }
  return value.trim();
}

/** Parse a new quiz draft only, with no server IDs and no side effects. */
export function parseQuizImport(text: string): QuizImport {
  if (new TextEncoder().encode(text).length > MAX_QUIZ_IMPORT_BYTES) {
    throw new Error('Le JSON dépasse la limite de 256 Kio.');
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('Le fichier ne contient pas un JSON valide.');
  }
  const body = objectFields(raw, ['title', 'coefficient', 'questions'], 'QCM');
  const title = requiredText(body.title, 'Titre');
  const coefficient = body.coefficient === undefined ? 1 : body.coefficient;
  if (
    typeof coefficient !== 'number' ||
    !Number.isFinite(coefficient) ||
    coefficient <= 0
  ) {
    throw new Error('Le coefficient doit être un nombre positif.');
  }
  if (
    !Array.isArray(body.questions) ||
    body.questions.length < 1 ||
    body.questions.length > 100
  ) {
    throw new Error('Le QCM doit contenir de 1 à 100 questions.');
  }
  const questions = body.questions.map(
    (rawQuestion, index): ImportedQuestion => {
      const context = `Question ${index + 1}`;
      const q = objectFields(
        rawQuestion,
        [
          'label',
          'type',
          'choices',
          'correctChoiceIndex',
          'timerSeconds',
          'playMode',
        ],
        context
      );
      if (q.type !== undefined && q.type !== 'qcm') {
        throw new Error(
          `${context} : l’import accepte uniquement les QCM à réponse unique.`
        );
      }
      const label = requiredText(q.label, context);
      if (
        !Array.isArray(q.choices) ||
        q.choices.length < 2 ||
        q.choices.length > 12
      ) {
        throw new Error(`${context} : de 2 à 12 choix sont attendus.`);
      }
      const choices = q.choices.map((choice, i) => {
        const field = `${context}, choix ${i + 1}`;
        return requiredText(
          objectFields(choice, ['label'], field).label,
          field
        );
      });
      const normalized = choices.map((choice) =>
        choice.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ')
      );
      if (new Set(normalized).size !== choices.length) {
        throw new Error(`${context} : deux choix sont identiques.`);
      }
      const i = q.correctChoiceIndex;
      if (
        typeof i !== 'number' ||
        !Number.isInteger(i) ||
        i < 0 ||
        i >= choices.length
      ) {
        throw new Error(
          `${context} : indiquez une seule bonne réponse par son indice, à partir de 0.`
        );
      }
      const timerSeconds = q.timerSeconds;
      if (
        timerSeconds !== undefined &&
        (typeof timerSeconds !== 'number' ||
          !Number.isInteger(timerSeconds) ||
          timerSeconds < 1 ||
          timerSeconds > 300)
      ) {
        throw new Error(
          `${context} : la durée doit être comprise entre 1 et 300 secondes.`
        );
      }
      const playMode = q.playMode;
      if (
        playMode !== undefined &&
        playMode !== 'course' &&
        playMode !== 'discovery'
      ) {
        throw new Error(
          `${context} : mode attendu « course » ou « discovery ».`
        );
      }
      return { label, choices, correctChoiceIndex: i, timerSeconds, playMode };
    }
  );
  return { title, coefficient, questions };
}
