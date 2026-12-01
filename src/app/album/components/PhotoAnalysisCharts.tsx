"use client";

import type { ImageAnalysisResult } from '@/app/model/photo';
import { Bar, Radar } from '@/components/photo-analysis-charts';
import { calculateToneMatches } from '@/utils/image-tone';

const HISTOGRAM_BIN_SIZE = 8;
const histogramLabels = Array.from({ length: 256 / HISTOGRAM_BIN_SIZE }, (_, index) => {
    const start = index * HISTOGRAM_BIN_SIZE;
    return `${start}–${start + HISTOGRAM_BIN_SIZE - 1}`;
});

function groupHistogram(histogram: number[]) {
    return histogramLabels.map((_, index) => {
        const start = index * HISTOGRAM_BIN_SIZE;
        return histogram.slice(start, start + HISTOGRAM_BIN_SIZE).reduce((sum, count) => sum + count, 0);
    });
}

function histogramScales(xTitle: string) {
    return {
        x: {
            alignToPixels: true,
            title: { display: true, text: xTitle, color: '#d4d4d4' },
            ticks: {
                autoSkip: false,
                maxRotation: 0,
                color: '#d4d4d4',
                callback: (_value: string | number, index: number) => {
                    if (index === histogramLabels.length - 1) return '255';
                    return index % 8 === 0 ? String(index * HISTOGRAM_BIN_SIZE) : null;
                },
            },
            grid: { display: false },
        },
        y: {
            alignToPixels: true,
            beginAtZero: true,
            title: { display: true, text: '像素数量', color: '#d4d4d4' },
            ticks: { maxTicksLimit: 5, color: '#d4d4d4' },
            grid: { color: 'rgba(255, 255, 255, 0.14)' },
        },
    };
}

const HistogramChart = ({ histogram }: { histogram: number[] }) => {
    const data = {
        labels: histogramLabels,
        datasets: [{
            label: '像素数量',
            data: groupHistogram(histogram),
            backgroundColor: '#93c5fd',
            borderWidth: 0,
            categoryPercentage: 0.94,
            barPercentage: 1,
        }],
    };

    return (
        <div className="relative h-64">
            <Bar
                data={data}
                options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: histogramScales('亮度值 (0–255)'),
                }}
            />
        </div>
    );
};

const RGBHistogramChart = ({ rgbHistograms }: { rgbHistograms: ImageAnalysisResult['brightness']['rgbHistograms'] }) => {
    const data = {
        labels: histogramLabels,
        datasets: [
            { label: '红', data: groupHistogram(rgbHistograms.red), backgroundColor: '#f87171' },
            { label: '绿', data: groupHistogram(rgbHistograms.green), backgroundColor: '#4ade80' },
            { label: '蓝', data: groupHistogram(rgbHistograms.blue), backgroundColor: '#60a5fa' },
        ],
    };

    return (
        <div className="relative h-64">
            <Bar
                data={data}
                options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    datasets: { bar: { borderWidth: 0, categoryPercentage: 0.94, barPercentage: 1 } },
                    plugins: {
                        legend: {
                            labels: { usePointStyle: true, boxWidth: 8, padding: 12, color: '#e5e5e5' },
                        },
                    },
                    scales: histogramScales('色彩值 (0–255)'),
                }}
            />
        </div>
    );
};

// 影调匹配度雷达图组件
const ToneMatchRadarChart = ({ analysisResult }: { analysisResult: ImageAnalysisResult }) => {
    const { toneAnalysis } = analysisResult;
    const matches = calculateToneMatches(analysisResult);

    const data = {
        labels: Object.keys(matches),
        datasets: [
            {
                label: '匹配度 (%)',
                data: Object.values(matches),
                backgroundColor: 'rgba(59, 130, 246, 0.2)',
                borderColor: 'rgba(59, 130, 246, 1)',
                borderWidth: 2,
                fill: true,
                pointBackgroundColor: 'rgba(59, 130, 246, 1)',
                pointBorderColor: '#fff',
                pointHoverBackgroundColor: '#fff',
                pointHoverBorderColor: 'rgba(59, 130, 246, 1)',
            },
        ],
    };

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: false,
            },
        },
        scales: {
            r: {
                angleLines: {
                    display: true,
                    color: 'rgba(255, 255, 255, 0.2)',
                },
                grid: {
                    color: 'rgba(255, 255, 255, 0.2)',
                },
                suggestedMin: 0,
                suggestedMax: 100,
                ticks: {
                    stepSize: 20,
                    color: '#d4d4d4',
                    backdropColor: 'transparent', // 明确设置背景为透明
                    callback: function (value: any) {
                        return value + '%';
                    },
                },
                pointLabels: {
                    font: {
                        size: 12,
                    },
                    color: 'rgba(255, 255, 255, 0.8)',
                    backdropColor: 'transparent', // 明确设置背景为透明
                    callback: function (label: string) {
                        return label === toneAnalysis.type ? `★ ${label}` : label;
                    },
                },
            },
        },
    };

    return (
        <div className="relative h-80">
            <Radar data={data} options={options} />
        </div>
    );
};

// 摄影十区域可视化组件
const TenZoneChart = ({ histogram }: { histogram: number[] }) => {
    // 将256个亮度值分成10个区域
    const zones = [];
    for (let i = 0; i < 10; i++) {
        const start = Math.floor(i * 25.5);
        const end = Math.floor((i + 1) * 25.5);
        const count = histogram.slice(start, end).reduce((sum, val) => sum + val, 0);
        zones.push(count);
    }

    const totalPixels = zones.reduce((sum, val) => sum + val, 0);
    const zonePercentages = zones.map(count => (count / totalPixels * 100));

    const data = {
        labels: ['区域1', '区域2', '区域3', '区域4', '区域5', '区域6', '区域7', '区域8', '区域9', '区域10'],
        datasets: [
            {
                label: '像素分布 (%)',
                data: zonePercentages,
                backgroundColor: [
                    '#1a1a1a', '#2d2d2d', '#404040', // 低调区 (1-3)
                    '#535353', '#666666', '#797979', '#8c8c8c', // 中调区 (4-7)
                    '#9f9f9f', '#b2b2b2', '#c5c5c5', // 高调区 (8-10)
                ],
                borderColor: 'rgba(255, 255, 255, 0.2)',
                borderWidth: 1,
            },
        ],
    };

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: false,
            },
        },
        scales: {
            x: {
                alignToPixels: true,
                display: true,
                title: {
                    display: true,
                    text: '摄影区域',
                    color: 'rgba(255, 255, 255, 0.8)',
                },
                ticks: {
                    color: '#d4d4d4',
                },
                grid: {
                    color: 'rgba(255, 255, 255, 0.1)',
                },
            },
            y: {
                alignToPixels: true,
                display: true,
                title: {
                    display: true,
                    text: '像素分布 (%)',
                    color: 'rgba(255, 255, 255, 0.8)',
                },
                ticks: {
                    color: '#d4d4d4',
                },
                grid: {
                    color: 'rgba(255, 255, 255, 0.1)',
                },
                beginAtZero: true,
                max: Math.max(...zonePercentages) * 1.1,
            },
        },
    };

    return (
        <div className="relative h-64">
            <Bar data={data} options={options} />
        </div>
    );
};

const chartHeadingClass = 'mb-2 text-sm font-medium text-neutral-200';
const chartNoteClass = 'mt-2 text-xs leading-relaxed text-neutral-400';

export default function PhotoAnalysisCharts({ imageAnalysis }: { imageAnalysis: ImageAnalysisResult }) {
    const { brightness } = imageAnalysis;

    return (
        <>
        <section>
            <h4 className={chartHeadingClass}>亮度直方图</h4>
            <HistogramChart histogram={brightness.histogram} />
            <p className={chartNoteClass}>每根柱汇总 8 个连续亮度值的像素数量。</p>
        </section>
        <section>
            <h4 className={chartHeadingClass}>十大影调匹配度</h4>
            <ToneMatchRadarChart analysisResult={imageAnalysis} />
            <p className={chartNoteClass}>带星号的影调为最终识别结果。</p>
        </section>
        <section>
            <h4 className={chartHeadingClass}>RGB 三通道色彩分布</h4>
            <RGBHistogramChart rgbHistograms={brightness.rgbHistograms} />
        </section>
        <section>
            <h4 className={chartHeadingClass}>摄影十区域分布</h4>
            <TenZoneChart histogram={brightness.histogram} />
        </section>
        </>
    );
}
