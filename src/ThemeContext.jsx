// src/ThemeContext.jsx
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { supabase } from './supabaseClient'
import { loadDressupItems, getCachedItems, getDefaultItems } from './dressupService'

const ThemeContext = createContext()
export const useTheme = () => useContext(ThemeContext)

// 辅助：把颜色调暗/加深
function darkenColor(hex, amount = 30) {
  if (!hex || !hex.startsWith('#')) return '#357ABD'
  const num = parseInt(hex.slice(1), 16)
  const r = Math.max(0, (num >> 16) - amount)
  const g = Math.max(0, ((num >> 8) & 0x00FF) - amount)
  const b = Math.max(0, (num & 0x0000FF) - amount)
  return `#${(r << 16 | g << 8 | b).toString(16).padStart(6, '0')}`
}

// 辅助：从 style_value 生成所有 CSS 变量
function buildCSSVariables(styleValue, imageUrl) {
  const p = styleValue || {}
  const primary = p.primary || '#4A90D9'
  const bg = p.bg || '#F5F7FA'
  const card = p.card || '#FFFFFF'
  const text = p.text || '#333333'
  const gradientEnd = darkenColor(primary, 40)

  const vars = {
    '--primary': primary,
    '--primary-light': primary + '33',
    '--gradient-start': primary,
    '--gradient-end': gradientEnd,
    '--bg': bg,
    '--bg-card': card,
    '--text': text,
    '--text-primary': text,
    '--text-secondary': text === '#333333' ? '#999999' : (text === '#E0E0E0' ? '#AAAAAA' : '#666666'),
    '--border': text === '#333333' ? '#E8ECF0' : 'rgba(255,255,255,0.1)',
    '--border-color': text === '#333333' ? '#E8ECF0' : 'rgba(255,255,255,0.1)',
    '--card': card,
    '--header-bg': card,
    '--tab-bg': card,
    '--tab-active-bg': primary + '22',
    '--shadow-color': text === '#333333' ? 'rgba(0,0,0,0.06)' : 'rgba(0,0,0,0.3)',
  }

  // 背景图支持
  if (imageUrl) {
    vars['--theme-bg-image'] = `url(${imageUrl})`
  } else {
    vars['--theme-bg-image'] = 'none'
  }

  return vars
}

// 全局应用 CSS 变量
function applyGlobalCSSVariables(vars) {
  const root = document.documentElement
  Object.entries(vars).forEach(([key, value]) => {
    root.style.setProperty(key, value)
  })
}

export const ThemeProvider = ({ children }) => {
  const [themeId, setThemeId] = useState(() => localStorage.getItem('dazi_theme_id') || 'default')
  const [cardStyle, setCardStyle] = useState(() => localStorage.getItem('dazi_card_style') || 'blue')
  const [homepageStyle, setHomepageStyle] = useState(() => localStorage.getItem('dazi_homepage_style') || 'blue')
  const [bubbleStyle, setBubbleStyle] = useState(() => localStorage.getItem('dazi_bubble_style') || 'default')
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    loadUserStyles()
    ;['frame', 'card', 'homepage', 'theme', 'bubble'].forEach(t => loadDressupItems(t))
  }, [])

  // 当 themeId 变化时，全局应用 CSS 变量
  useEffect(() => {
    const items = getCachedItems('theme') || getDefaultItems('theme')
    const theme = items.find(i => i.item_id === themeId)
    const sv = theme?.style_value || {}
    const imageUrl = theme?.image_url || null
    const vars = buildCSSVariables(sv, imageUrl)
    applyGlobalCSSVariables(vars)
  }, [themeId])

  const loadUserStyles = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoaded(true); return }
      const { data, error } = await supabase
        .from('profiles')
        .select('theme_id, card_style, homepage_style, bubble_style')
        .eq('id', user.id)
        .single()
      if (error) throw error
      if (!data) { setLoaded(true); return }
      if (data.theme_id) { setThemeId(data.theme_id); localStorage.setItem('dazi_theme_id', data.theme_id) }
      if (data.card_style) { setCardStyle(data.card_style); localStorage.setItem('dazi_card_style', data.card_style) }
      if (data.homepage_style) { setHomepageStyle(data.homepage_style); localStorage.setItem('dazi_homepage_style', data.homepage_style) }
      if (data.bubble_style) { setBubbleStyle(data.bubble_style); localStorage.setItem('dazi_bubble_style', data.bubble_style) }
    } catch (e) { console.warn('加载用户样式失败，使用本地缓存', e.message) }
    finally { setLoaded(true) }
  }

  const saveThemeId = useCallback(async (val) => {
    setThemeId(val)
    localStorage.setItem('dazi_theme_id', val)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) await supabase.from('profiles').update({ theme_id: val }).eq('id', user.id)
    } catch (e) { console.warn('保存 theme_id 失败', e.message) }
  }, [])

  const saveCardStyle = useCallback(async (val) => {
    setCardStyle(val)
    localStorage.setItem('dazi_card_style', val)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) await supabase.from('profiles').update({ card_style: val }).eq('id', user.id)
    } catch (e) { console.warn('保存 card_style 失败', e.message) }
  }, [])

  const saveHomepageStyle = useCallback(async (val) => {
    setHomepageStyle(val)
    localStorage.setItem('dazi_homepage_style', val)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) await supabase.from('profiles').update({ homepage_style: val }).eq('id', user.id)
    } catch (e) { console.warn('保存 homepage_style 失败', e.message) }
  }, [])

  const saveBubbleStyle = useCallback(async (val) => {
    setBubbleStyle(val)
    localStorage.setItem('dazi_bubble_style', val)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) await supabase.from('profiles').update({ bubble_style: val }).eq('id', user.id)
    } catch (e) { console.warn('保存 bubble_style 失败', e.message) }
  }, [])

  const getCurrentHomepageStyle = () => {
    const items = getCachedItems('homepage') || getDefaultItems('homepage')
    return items.find(i => i.item_id === homepageStyle) || items[0] || {}
  }

  const currentHomepageStyle = getCurrentHomepageStyle()

  return (
    <ThemeContext.Provider value={{
      themeId, cardStyle, homepageStyle, homepageStyleId: homepageStyle,
      bubbleStyle, bubbleStyleId: bubbleStyle,
      loaded,
      setThemeId: saveThemeId, updateTheme: saveThemeId,
      setCardStyle: saveCardStyle,
      setHomepageStyle: saveHomepageStyle, updateHomepageStyle: saveHomepageStyle,
      setBubbleStyle: saveBubbleStyle, updateBubbleStyle: saveBubbleStyle,
      currentHomepageStyle,
    }}>
      {children}
    </ThemeContext.Provider>
  )
}

export default ThemeContext
