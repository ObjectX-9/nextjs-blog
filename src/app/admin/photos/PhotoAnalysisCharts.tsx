'use client';

import { HistogramChart, RGBHistogramChart, TenZoneChart, ToneMatchRadarChart } from '@/app/admin/image-analysis/ImageCharts';
import type { ImageAnalysisResult } from '@/app/model/photo';
import { calculateToneMatches } from '@/utils/image-tone';

const headingClass = 'mb-2 text-sm font-medium';

export default function PhotoAnalysisCharts({ imageAnalysis }: { imageAnalysis: ImageAnalysisResult }) {
  const { brightness, toneAnalysis } = imageAnalysis;

  return (
    <div className="admin-theme min-w-0 space-y-5 rounded-lg bg-card p-3 text-foreground">
      <section>
        <h4 className={headingClass}>亮度直方图</h4>
        <HistogramChart histogram={brightness.histogram} />
      </section>
      <section>
        <h4 className={headingClass}>十大影调匹配度</h4>
        <ToneMatchRadarChart matches={calculateToneMatches(imageAnalysis)} toneType={toneAnalysis.type} />
        <p className="mt-2 text-xs text-muted-foreground">带星号的影调为最终识别结果。</p>
      </section>
      <section>
        <h4 className={headingClass}>RGB 三通道色彩分布</h4>
        <RGBHistogramChart rgbHistograms={brightness.rgbHistograms} />
      </section>
      <section>
        <h4 className={headingClass}>摄影十区域分布</h4>
        <TenZoneChart histogram={brightness.histogram} />
      </section>
    </div>
  );
}
