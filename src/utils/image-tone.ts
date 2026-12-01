import type { ImageAnalysisResult } from "@/app/model/photo";

export function calculateToneMatches({ toneAnalysis, brightness }: ImageAnalysisResult) {
    const { zones } = toneAnalysis;
    const { average } = brightness;
    const tonalRange = brightness.max - brightness.min;
    const simpleContrast = tonalRange / 255; // 简化的对比度计算

    return {
        高长调: Math.min(100, zones.high * 1.2 + (tonalRange > 200 ? 30 : 0) + (simpleContrast > 0.7 ? 20 : 0)),
        高中调: Math.min(100, zones.high * 1.1 + (zones.mid > 20 ? 20 : 0) + (average > 180 ? 20 : 0)),
        高短调: Math.min(100, zones.high * 1.3 + (tonalRange < 100 ? 30 : 0) + (simpleContrast < 0.3 ? 20 : 0)),
        中长调: Math.min(100, zones.mid * 1.2 + (tonalRange > 200 ? 30 : 0) + (Math.abs(average - 128) < 30 ? 20 : 0)),
        中中调: Math.min(100, zones.mid * 1.3 + (simpleContrast < 0.5 ? 20 : 0) + (Math.abs(average - 128) < 20 ? 30 : 0)),
        中短调: Math.min(100, zones.mid * 1.1 + (tonalRange < 100 ? 30 : 0) + (simpleContrast < 0.3 ? 25 : 0)),
        低长调: Math.min(100, zones.low * 1.2 + (tonalRange > 200 ? 30 : 0) + (simpleContrast > 0.7 ? 20 : 0)),
        低中调: Math.min(100, zones.low * 1.1 + (zones.mid > 20 ? 20 : 0) + (average < 100 ? 20 : 0)),
        低短调: Math.min(100, zones.low * 1.3 + (tonalRange < 100 ? 30 : 0) + (simpleContrast < 0.3 ? 20 : 0)),
        全长调: Math.min(100, (zones.low > 25 && zones.high > 25 && zones.mid < 30 ? 80 : 0) + (simpleContrast > 0.8 ? 20 : 0))
    };
}
