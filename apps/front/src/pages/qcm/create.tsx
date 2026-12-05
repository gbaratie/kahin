import React, { useState } from 'react';
import Head from 'next/head';
import { Alert, Box, Button } from '@mui/material';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import AdminRouteGuard from '@/components/AdminRouteGuard';
import { useCreateQuiz } from '@/qcm/hooks/useCreateQuiz';
import QcmImportDialog from '@/qcm/components/QcmImportDialog';
import QcmForm, {
  initialQuestion,
  draftToPayload,
} from '@/qcm/components/QcmForm';

function QcmCreatePageContent() {
  const router = useRouter();
  const { execute: createQuiz, loading, error } = useCreateQuiz();
  const [title, setTitle] = useState('');
  const [coefficient, setCoefficient] = useState(1);
  const [questions, setQuestions] = useState([initialQuestion()]);
  const [showImport, setShowImport] = useState(false);
  const [imported, setImported] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const quiz = await createQuiz(
      draftToPayload(title, questions, coefficient)
    );
    if (quiz) {
      router.push(
        imported ? `/qcm/edit/quiz?quizId=${encodeURIComponent(quiz.id)}` : '/'
      );
    }
  };

  const handleSaveAndLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    const quiz = await createQuiz(
      draftToPayload(title, questions, coefficient)
    );
    if (quiz) router.push(`/qcm/launch?quizId=${quiz.id}`);
  };

  return (
    <Layout>
      <Head>
        <title>Créer un QCM</title>
      </Head>
      <Box sx={{ maxWidth: 1100, mx: 'auto', px: 2, pt: 2 }}>
        <Button
          variant="outlined"
          disabled={loading}
          onClick={() => setShowImport(true)}
        >
          Importer un QCM JSON
        </Button>
        {imported && (
          <Alert severity="info" sx={{ mt: 2 }}>
            Brouillon chargé. Relisez les questions puis enregistrez le QCM.
            Aucune session ne sera lancée.
          </Alert>
        )}
      </Box>
      {showImport && (
        <QcmImportDialog
          onClose={() => setShowImport(false)}
          onLoad={({
            title: importedTitle,
            coefficient: importedCoefficient,
            questions: importedQuestions,
          }) => {
            setTitle(importedTitle);
            setCoefficient(importedCoefficient);
            setQuestions(
              importedQuestions.map(
                ({ timerSeconds, playMode, ...question }) => ({
                  ...initialQuestion(),
                  ...question,
                  ...(timerSeconds === undefined ? {} : { timerSeconds }),
                  ...(playMode === undefined ? {} : { playMode }),
                })
              )
            );
            setImported(true);
            setShowImport(false);
          }}
        />
      )}
      <QcmForm
        pageTitle="Créer un QCM"
        title={title}
        onTitleChange={setTitle}
        coefficient={coefficient}
        onCoefficientChange={setCoefficient}
        questions={questions}
        setQuestions={setQuestions}
        onSubmit={handleSave}
        loading={loading}
        submitLabel={loading ? 'Enregistrement…' : 'Enregistrer'}
        secondarySubmitLabel={
          loading ? 'Enregistrement…' : 'Enregistrer et lancer'
        }
        onSecondarySubmit={imported ? undefined : handleSaveAndLaunch}
        error={error}
      />
    </Layout>
  );
}

export default function QcmCreatePage() {
  return (
    <AdminRouteGuard>
      <QcmCreatePageContent />
    </AdminRouteGuard>
  );
}
