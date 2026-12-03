import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

const resources = {
  en: {
    translation: {
      home: 'Home',
      menu: 'Our menu',
      explore: 'Explore our menu',
      cart: 'Bag',
      signIn: 'Sign in',
      headline: 'Discover the Taste of Japan.',
      subtitle: 'Fresh, authentic and delicious Japanese cuisine.',
      search: 'Find your favourite...',
      theme: 'Toggle theme',
      language: '日本語'
    }
  },
  ja: {
    translation: {
      home: 'ホーム',
      menu: 'メニュー',
      explore: 'メニューを見る',
      cart: 'かご',
      signIn: 'ログイン',
      headline: '日本の味を発見しよう。',
      subtitle: '新鮮で、本格的な美味しい和食。',
      search: 'お気に入りを探す...',
      theme: 'テーマ切替',
      language: 'English'
    }
  }
}

i18n.use(initReactI18next).init({
  resources,
  lng: localStorage.getItem('sakura-language') || 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false }
})

export default i18n
