// أيقونات خطية صغيرة، تأخذ لون النص.
const paths = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.6-6 8-6s8 2 8 6',
  chat: 'M4 5h16v11H9l-5 4z',
  bell: 'M6 16V10a6 6 0 1112 0v6l2 2H4zM10 21h4',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  heart: 'M12 20C5 15 3 12 3 8.5A4.5 4.5 0 0112 6a4.5 4.5 0 019 2.5c0 3.500-2 6.500-9 11.500z',
  briefcase: 'M4 8h16v12H4zM9 8V5h6v3M4 13h16',
  shield: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5',
  star: 'M12 3l2.700 5.600 6 .8-4.400 4.200 1.100 6L12 16.700 6.600 19.600l1.100-6L3.300 9.400l6-.8z',
  lock: 'M6 11h12v10H6zM8.500 11V7.500a3.500 3.500 0 017 0V11',
  device: 'M7 3h10v18H7zM11 18h2',
  settings: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
  chevron: 'M15 5l-7 7 7 7',
  back: 'M9 5l7 7-7 7',
  send: 'M20 4L4 11l7 2 2 7zM11 13l9-9',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9h.01',
  more: 'M12 5h.01M12 12h.01M12 19h.01',
  plus: 'M12 5v14M5 12h14',
  share: 'M18 8a3 3 0 100-6 3 3 0 000 6zM6 15a3 3 0 100-6 3 3 0 000 6zM18 22a3 3 0 100-6 3 3 0 000 6zM8.600 13.500l6.800 4M15.400 6.500l-6.800 4',
  users: 'M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM2.500 20c0-3.500 3-5.500 6.500-5.500s6.500 2 6.500 5.500M16 4.500a3.500 3.500 0 010 6.500M18 14.700c2.200.700 3.500 2.500 3.500 5.300',
  pin: 'M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11zM12 12a2 2 0 100-4 2 2 0 000 4z',
  money: 'M3 7h18v10H3zM12 14.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5z',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
}

export type IconName = keyof typeof paths

export function Icon({ name, className = 'size-6' }: { name: IconName; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d={paths[name]} />
    </svg>
  )
}
