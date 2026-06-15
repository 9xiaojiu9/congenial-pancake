// src/stylePresets.js
export const cardStyles = {
  blue: { id: 'blue', name: '默认蓝', previewColor: '#4A90D9', previewGradient: 'linear-gradient(135deg, #4A90D9, #357ABD)', headerBg: 'linear-gradient(135deg, #4A90D9, #357ABD)', headerTextColor: '#FFFFFF', badgeBg: 'rgba(255,255,255,0.2)', badgeText: '#FFFFFF', tagBg: 'rgba(255,255,255,0.15)', tagText: '#FFFFFF', accentColor: '#4A90D9' },
  warmSun: { id: 'warmSun', name: '暖阳', previewColor: '#FF8C42', previewGradient: 'linear-gradient(135deg, #FF8C42, #FFB347)', headerBg: 'linear-gradient(135deg, #FF8C42, #FFB347)', headerTextColor: '#FFFFFF', badgeBg: 'rgba(255,255,255,0.2)', badgeText: '#FFFFFF', tagBg: 'rgba(255,255,255,0.15)', tagText: '#FFFFFF', accentColor: '#FF8C42' },
  aurora: { id: 'aurora', name: '极光', previewColor: '#6C5CE7', previewGradient: 'linear-gradient(135deg, #6C5CE7, #A29BFE, #00CEC9)', headerBg: 'linear-gradient(135deg, #6C5CE7, #A29BFE, #00CEC9)', headerTextColor: '#FFFFFF', badgeBg: 'rgba(255,255,255,0.2)', badgeText: '#FFFFFF', tagBg: 'rgba(255,255,255,0.15)', tagText: '#FFFFFF', accentColor: '#6C5CE7' },
}

export const homepageStyles = {
  blue: { id: 'blue', name: '默认蓝', bg: 'linear-gradient(135deg, #4A90D9, #357ABD)', background: 'linear-gradient(135deg, #4A90D9, #357ABD)', desc: '沉稳的蓝色渐变' },
  dark: { id: 'dark', name: '暗夜', bg: 'linear-gradient(135deg, #2C3E50, #1A1A2E)', background: 'linear-gradient(135deg, #2C3E50, #1A1A2E)', desc: '深邃的暗夜风格' },
  nature: { id: 'nature', name: '自然', bg: 'linear-gradient(135deg, #11998e, #38ef7d)', background: 'linear-gradient(135deg, #11998e, #38ef7d)', desc: '清新的自然风格' },
}

export const themes = {
  default: { id: 'default', name: '默认蓝', previewColor: '#4A90D9', bg: '#F5F7FA', primary: '#4A90D9', card: '#FFFFFF', text: '#333333', desc: '经典的蓝色主题' },
  peach: { id: 'peach', name: '蜜桃粉', previewColor: '#FF6B9D', bg: '#FFF5F7', primary: '#FF6B9D', card: '#FFFFFF', text: '#4A3740', desc: '甜美的粉色主题' },
  dark: { id: 'dark', name: '暗黑', previewColor: '#BB86FC', bg: '#121212', primary: '#BB86FC', card: '#1E1E1E', text: '#E0E0E0', desc: '酷炫的暗黑主题' },
}

export const framePresets = {
  none: { id: 'none', name: '无', border: 'none' },
  gold: { id: 'gold', name: '金色框', border: '3px solid #FFD700' },
  silver: { id: 'silver', name: '银色框', border: '3px solid #C0C0C0' },
  rainbow: { id: 'rainbow', name: '彩虹框', border: '3px solid transparent' },
}

export const bubbleStyles = {
  default: { id: 'default', name: '默认', bgColor: '#FFFFFF', textColor: '#333333', borderRadius: '12px' },
  rounded: { id: 'rounded', name: '圆润', bgColor: '#F0F0F0', textColor: '#333333', borderRadius: '20px' },
  gradient: { id: 'gradient', name: '渐变', bg: 'linear-gradient(135deg, #667eea, #764ba2)', textColor: '#FFFFFF', borderRadius: '12px' },
}

export const getCardStyle = (id) => cardStyles[id] || cardStyles.blue
export const getHomepageStyle = (id) => homepageStyles[id] || homepageStyles.blue
export const getTheme = (id) => themes[id] || themes.default

// 兼容旧导入（数组版本支持 .map()）
export const CARD_STYLES = Object.values(cardStyles)
export const HOMEPAGE_STYLES = Object.values(homepageStyles)
export const THEMES = Object.values(themes)
export const FRAME_PRESETS = Object.values(framePresets)
export const BUBBLE_STYLES = Object.values(bubbleStyles)
