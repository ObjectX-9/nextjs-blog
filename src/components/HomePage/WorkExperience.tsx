interface Experience {
  _id: string;
  description: string;
  companyUrl: string;
  company: string;
  position: string;
  startDate: string;
  endDate: string | null;
}

interface WorkExperienceProps {
  experiences: Experience[];
  calculateDuration: (startDate: string, endDate: string | null) => { years: number; months: number };
}

export const WorkExperience = memo(function WorkExperience({ experiences, calculateDuration }: WorkExperienceProps) {
  const ensureHttps = (url: string) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }
    return `https://${url}`;
  };

  return (
    <div className="space-y-8">
      {experiences.map((experience) => {
        const { years, months } = calculateDuration(
          experience.startDate,
          experience.endDate
        );
        return (
          <div key={experience._id} className="mb-6 bg-white rounded-lg hover:bg-gray-50 transition-colors duration-200 motion-reduce:transition-none">
            <div className="flex flex-wrap items-center justify-between mb-3">
              <div className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <a
                  href={ensureHttps(experience.companyUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 text-gray-800 font-semibold hover:text-gray-600 transition-colors duration-200 [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
                >
                  {experience.company}
                </a>
                <span className="max-w-full px-2 py-0.5 rounded text-gray-700 text-sm [overflow-wrap:anywhere]">
                  {experience.position}
                </span>
              </div>
            </div>
            <div className="text-gray-600 mb-3 leading-relaxed [overflow-wrap:anywhere]">
              {experience.description}
            </div>
            <div className="text-gray-500 text-sm tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>工作时长：<span className="font-medium">{years}年{months}个月</span></span>
              <span>工作时期：<span className="font-medium">{experience.startDate} - {experience.endDate || '至今'}</span></span>
            </div>
          </div>
        );
      })}
    </div>
  );
});
import { memo } from "react";

