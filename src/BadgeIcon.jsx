// src/BadgeIcon.jsx
import React from 'react';

export default function BadgeIcon({ badge, size = 'large' }) {
  const imgSize = size === 'large' ? 28 : 18;
  const src = size === 'large' ? badge.image_url : badge.image_url_small;

  return (
    <img
      src={src}
      alt={badge.name}
      title={badge.name}
      style={{
        width: imgSize,
        height: imgSize,
        objectFit: 'contain',
        display: 'inline-block',
        verticalAlign: 'middle',
      }}
    />
  );
}
