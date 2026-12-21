import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'
document.documentElement.dataset.theme = localStorage.getItem('petopia-theme') || 'light'
export function ThemeSwitch() {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark')
  return (
    <button
      className="p-2 rounded-full hover:bg-slate-100"
      aria-label="Dark mode"
      aria-pressed={dark}
      onClick={() => {
        const theme = dark ? 'light' : 'dark'
        document.documentElement.dataset.theme = theme
        localStorage.setItem('petopia-theme', theme)
        setDark(!dark)
      }}
    >
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  )
}
