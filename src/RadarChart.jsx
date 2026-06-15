import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';

const DIMENSIONS = ['透视', '结构', '比例', '光影', '色彩', '构成', '完成度'];

export default function RadarChart({ scores }) {
  const chartRef = useRef(null);
  const chartInstance = useRef(null);

  useEffect(() => {
    if (!chartRef.current) return;

    // 如果已有实例，先销毁
    if (chartInstance.current) {
      chartInstance.current.dispose();
      chartInstance.current = null;
    }

    const chart = echarts.init(chartRef.current);
    chartInstance.current = chart;

    const values = DIMENSIONS.map(d => scores[d] || 0);

    const option = {
      radar: {
        center: ['50%', '50%'],
        radius: '65%',
        indicator: DIMENSIONS.map(d => ({ name: d, max: 100 })),
        axisName: {
          color: '#555',
          fontSize: 12,
          fontWeight: 'bold',
        },
        splitArea: {
          areaStyle: {
            color: ['rgba(74, 144, 217, 0.02)', 'rgba(74, 144, 217, 0.06)']
          }
        },
        splitLine: {
          lineStyle: {
            color: 'rgba(74, 144, 217, 0.15)',
            width: 1,
          }
        },
        axisLine: {
          lineStyle: {
            color: 'rgba(74, 144, 217, 0.25)',
            width: 1,
          }
        }
      },
      series: [{
        type: 'radar',
        data: [{
          value: values,
          name: '我的能力',
          areaStyle: {
            color: 'rgba(74, 144, 217, 0.25)',
          },
          lineStyle: {
            color: '#4a90d9',
            width: 2.5,
          },
          itemStyle: {
            color: '#4a90d9',
          },
        }],
        symbol: 'circle',
        symbolSize: 7,
      }]
    };

    chart.setOption(option);

    const resizeHandler = () => {
      // ✅ 检查实例是否还存在，避免 disposed 报错
      if (chartInstance.current && !chartInstance.current.isDisposed()) {
        chartInstance.current.resize();
      }
    };
    window.addEventListener('resize', resizeHandler);

    return () => {
      window.removeEventListener('resize', resizeHandler);
      if (chartInstance.current && !chartInstance.current.isDisposed()) {
        chartInstance.current.dispose();
        chartInstance.current = null;
      }
    };
  }, [scores]);

  return <div ref={chartRef} style={{ width: '100%', height: 280 }} />;
}
