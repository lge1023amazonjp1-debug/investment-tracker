import { useTranslation as useTranslationOrg } from 'react-i18next';

export function useTranslation() {
  const { t, i18n } = useTranslationOrg();
  return { t, i18n };
}
