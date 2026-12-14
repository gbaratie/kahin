import type { AppProps } from 'next/app';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { QcmDependenciesProvider } from '@/qcm/QcmDependenciesContext';
import { AdminAuthProvider } from '@/contexts/AdminAuthContext';
import { ColorModeProvider } from '@/contexts/ColorModeContext';

export default function MyApp({ Component, pageProps }: AppProps) {
  const { basePath } = useRouter();

  return (
    <>
      <Head>
        <meta name="apple-mobile-web-app-title" content="QCM" />
        <meta name="theme-color" content="#0f1116" />
        <link rel="apple-touch-icon" sizes="180x180" href={`${basePath}/apple-touch-icon.png`} />
        <link rel="icon" type="image/png" sizes="32x32" href={`${basePath}/icons/favicon-32.png`} />
        <link rel="icon" type="image/png" sizes="16x16" href={`${basePath}/icons/favicon-16.png`} />
        <link rel="icon" sizes="any" href={`${basePath}/favicon.ico`} />
        <link rel="manifest" href={`${basePath}/manifest.webmanifest`} />
        <meta name="viewport" content="initial-scale=1, width=device-width" />
      </Head>
      <ColorModeProvider>
        <QcmDependenciesProvider>
          <AdminAuthProvider>
            <Component {...pageProps} />
          </AdminAuthProvider>
        </QcmDependenciesProvider>
      </ColorModeProvider>
    </>
  );
}
