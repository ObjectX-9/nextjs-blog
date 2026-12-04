"use client";

import { ArrowUpRight, Bookmark, Check, Layers, Pause, Play } from "lucide-react";
import { useState } from "react";
import type { MaterialExampleId } from "./material-examples";
import styles from "./material-examples.module.css";

const mobileExamples = {
  "workout-log": {
    title: "训练日志", period: "本周训练", value: "3 / 4", unit: "次", progress: 75,
    heading: "最近训练",
    rows: [["上肢力量", "42 分钟"], ["轻松跑", "28 分钟"], ["下肢力量", "48 分钟"]],
  },
  "focus-plan": {
    title: "今日专注", period: "专注倒计时", value: "18:24", unit: "", progress: 26,
    heading: "今日任务",
    rows: [["整理阅读笔记", "进行中"], ["梳理页面草图", "待开始"], ["回顾昨日计划", "已完成"]],
  },
  "expense-tracker": {
    title: "口袋记账", period: "本月支出", value: "¥1,286", unit: "", progress: 64,
    heading: "近期支出",
    rows: [["餐饮", "¥38.00"], ["交通", "¥12.50"], ["日用", "¥89.00"]],
  },
} as const;

function MobileExample({ id }: { id: keyof typeof mobileExamples }) {
  const { title, period, value, unit, progress, heading, rows } = mobileExamples[id];
  return (
    <div aria-hidden="true" className={styles.mobileExample} data-theme={id}>
      <div className={styles.mobileBody}>
        <h3>{title}</h3>
        <div className={styles.mobileMetric}>
          <p>{period}</p>
          <b>{value}</b>{unit && <small>{unit}</small>}
          <div className={styles.mobileProgress}><span style={{ width: `${progress}%` }} /></div>
        </div>
        <h4>{heading}</h4>
        <ul>
          {rows.map(([label, detail]) => (
            <li key={label}><span>{label}</span><small>{detail}</small></li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function MaterialExamplePreview({ id }: { id: MaterialExampleId }) {
  const [active, setActive] = useState(false);
  const [period, setPeriod] = useState(1);

  switch (id) {
    case "workout-log":
    case "focus-plan":
    case "expense-tracker":
      return <MobileExample id={id} />;
    case "save-feedback":
      return (
        <button type="button" aria-label="收藏" aria-pressed={active} onClick={() => setActive(!active)}
          className={styles.save}>
          {active ? <Check key="saved" size={16} aria-hidden="true" /> : <Bookmark key="idle" size={16} aria-hidden="true" />}
          {active ? "已收藏" : "收藏"}
        </button>
      );
    case "segmented-switch":
      return (
        <div role="group" aria-label="时间范围" data-selected={period} className={styles.segment}>
          {["日", "周", "月"].map((label, index) => (
            <button type="button" key={label} aria-pressed={period === index} onClick={() => setPeriod(index)}>{label}</button>
          ))}
        </div>
      );
    case "audio-meter":
      return (
        <button type="button" aria-label={active ? "暂停电平动画" : "播放电平动画"} onClick={() => setActive(!active)}
          data-playing={active} className={styles.meter}>
          <span className={styles.meterIcon} aria-hidden="true">{active ? <Pause size={15} /> : <Play size={15} />}</span>
          <span aria-hidden="true" className={styles.meterBars}>
            {["14px", "24px", "35px", "19px", "30px", "21px", "12px"].map((height) => (
              <span key={height} style={{ height }} />
            ))}
          </span>
        </button>
      );
    case "expand-card":
      return (
        <button type="button" aria-label="展开叠卡" aria-pressed={active} onClick={() => setActive(!active)}
          className={styles.stack}>
          <span><Layers size={17} aria-hidden="true" />{active ? "已展开" : "展开"}</span>
        </button>
      );
    case "studio-portfolio":
      return (
        <div aria-hidden="true" className={`${styles.website} ${styles.studio}`}>
          <div className={styles.websiteNav}><b>折页设计</b><span>作品　　关于</span></div>
          <div className={styles.studioBody}>
            <div><h3>让好点子<br />被看见</h3><p>品牌识别与数字体验工作室</p><span>查看作品 <ArrowUpRight /></span></div>
            <div className={styles.studioArt} />
          </div>
        </div>
      );
    case "analytics-dashboard":
      return (
        <div aria-hidden="true" className={`${styles.website} ${styles.dashboard}`}>
          <div className={styles.dashboardNav}><b>站点分析</b><span>概览</span><span>访客</span><span>页面</span></div>
          <div className={styles.dashboardBody}>
            <h3>流量概览</h3>
            <div className={styles.metrics}><span>独立访客<b>2,480</b></span><span>浏览量<b>6,320</b></span><span>较上周<b>+18%</b></span></div>
            <div className={styles.chart}><span>近 7 日访问趋势</span>
              <div>{["34%", "48%", "42%", "63%", "55%", "78%", "89%"].map((height) => <i key={height} style={{ height }} />)}</div>
            </div>
          </div>
        </div>
      );
    case "reading-journal":
      return (
        <div aria-hidden="true" className={`${styles.website} ${styles.journal}`}>
          <div className={styles.websiteNav}><b>周末札记</b><span>文章　　归档</span></div>
          <div className={styles.journalIntro}><p>本期阅读</p><h3>城市里的慢时间</h3><span>关于散步、街角书店和一个空出来的下午。</span></div>
          <div className={styles.journalArticles}>
            <div><b>翻到折起的那一页</b><span>阅读 4 分钟</span></div>
            <div><b>地图上没有的巷子</b><span>阅读 6 分钟</span></div>
          </div>
        </div>
      );
  }
}
