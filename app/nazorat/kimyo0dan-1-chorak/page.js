import NazoratTest from './NazoratTest'

export const metadata = {
  title: 'Nazorat testi',
  description: 'Yopiq nazorat sahifasi.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
  openGraph: {
    title: 'Nazorat testi',
    description: 'Yopiq sahifa.',
    images: [],
  },
  twitter: {
    card: 'summary',
    title: 'Nazorat testi',
    description: 'Yopiq sahifa.',
    images: [],
  },
}

export default function Kimyo0DanBirinchiChorakNazoratSahifa() {
  return <NazoratTest />
}
