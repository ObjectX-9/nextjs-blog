"use client";

import { useSiteStore } from "@/store/site";

interface Education {
  school: string;
  major: string;
  degree: string;
  startDate: string;
  endDate: string;
  certifications?: string[];
}

export const Education = () => {
  const education = useSiteStore(({ site }) => site?.author?.education);

  return (
    <div className="space-y-4">
      {education?.map((edu: Education, index: number) => (
        <div
          key={`${edu.school}-${index}`}
          className="group flex flex-wrap items-center gap-x-2 gap-y-1 py-2 hover:bg-gray-50 rounded-lg transition-colors duration-200 motion-reduce:transition-none"
        >
          <div className="min-w-0 flex-1 basis-48 [overflow-wrap:anywhere]">
            <p className="text-gray-600 flex items-center flex-wrap gap-2">
              <span>{edu.school}</span>
              <span aria-hidden="true" className="text-gray-300">|</span>
              <span>{edu.major}</span>
              <span aria-hidden="true" className="text-gray-300">|</span>
              <span>{edu.degree}</span>
              {edu.certifications?.length ? (
                <>
                  <span aria-hidden="true" className="text-gray-300">|</span>
                  {edu.certifications.map((cert, i) => (
                    <span key={cert} className="text-gray-600">
                      {cert}
                    </span>
                  ))}
                </>
              ) : null}
            </p>
          </div>
          <div className="shrink-0 text-gray-600 text-sm whitespace-nowrap tabular-nums">
            {new Date(edu.startDate).getFullYear()} -{" "}
            {new Date(edu.endDate).getFullYear()}
          </div>
        </div>
      ))}
    </div>
  );
};
