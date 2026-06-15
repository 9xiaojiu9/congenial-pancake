// src/ChatBubble.jsx
import React, { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import { getCachedItems, getDefaultItems } from './dressupService'

// 模块级缓存：每个用户的bubbleItem只查一次
const userBubbleCache = {}

async function getBubbleItemForUser(userId) {
  if (userBubbleCache[userId]) return userBubbleCache[userId]
  
  try {
    const { data } = await supabase
      .from('profiles')
      .select('bubble_style')
      .eq('id', userId)
      .single()
    
    const bubbleId = data?.bubble_style || 'default'
    const items = getCachedItems('bubble') || getDefaultItems('bubble')
    const item = items.find(i => i.item_id === bubbleId) || items[0]
    userBubbleCache[userId] = item
    return item
  } catch {
    const items = getDefaultItems('bubble')
    const item = items.find(i => i.item_id === 'default') || items[0]
    userBubbleCache[userId] = item
    return item
  }
}

function ChatBubble({ content, isMine, time, senderId }) {
  const [bubbleItem, setBubbleItem] = useState(null)

  useEffect(() => {
    if (senderId) {
      getBubbleItemForUser(senderId).then(setBubbleItem)
    }
  }, [senderId])

  const sv = bubbleItem?.style_value || {}
  const radius = sv.borderRadius || '12px'

  let bubbleStyle = {}
  if (bubbleItem?.image_url) {
    bubbleStyle = {
      backgroundImage: `url(${bubbleItem.image_url})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      color: '#fff',
    }
  } else if (sv.bg) {
    bubbleStyle = { background: sv.bg, color: sv.textColor || '#fff' }
  } else {
    bubbleStyle = { background: sv.bgColor || '#fff', color: sv.textColor || '#333' }
  }

  return (
    <div style={{
      marginBottom: 12,
      display: 'flex',
      flexDirection: 'column',
      alignItems: isMine ? 'flex-end' : 'flex-start',
    }}>
      <div style={{
        display: 'inline-block',
        padding: '10px 14px',
        fontSize: 14,
        maxWidth: '70%',
        lineHeight: 1.4,
        borderTopLeftRadius: radius,
        borderTopRightRadius: radius,
        borderBottomLeftRadius: isMine ? radius : '4px',
        borderBottomRightRadius: isMine ? '4px' : radius,
        boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
        wordBreak: 'break-word',
        ...bubbleStyle,
      }}>
        {content}
      </div>
      {time && (
        <div style={{ fontSize: 11, color: '#bbb', marginTop: 2 }}>
          {time}
        </div>
      )}
    </div>
  )
}

export default ChatBubble
