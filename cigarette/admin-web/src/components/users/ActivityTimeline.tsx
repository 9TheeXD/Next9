"use client";

import React from "react";
import { LuFileText, LuMessageCircle, LuAward, LuInfo, LuHeart } from "react-icons/lu";

interface Activity {
  type: string;
  date: string;
  description: string;
  details?: string;
}

interface Props {
  activities: Activity[];
}

export default function ActivityTimeline({ activities }: Props) {
  if (activities.length === 0) {
    return (
      <div className="glass-card p-8 text-center">
        <p className="text-cs-mute">ยังไม่มีประวัติกิจกรรม</p>
      </div>
    );
  }

  const getIcon = (type: string) => {
    switch (type) {
      case "log":
        return <LuFileText size={16} className="text-cs-aqua" />;
      case "craving":
        return <LuHeart size={16} className="text-cs-danger" />;
      case "badge":
        return <LuAward size={16} className="text-cs-amber" />;
      case "quiz":
        return <LuInfo size={16} className="text-cs-primary-deep" />;
      case "chat":
        return <LuMessageCircle size={16} className="text-cs-primary" />;
      default:
        return <LuFileText size={16} className="text-cs-mute" />;
    }
  };

  const getBgColor = (type: string) => {
    switch (type) {
      case "log":
        return "border-cs-aqua/30";
      case "craving":
        return "border-cs-danger/30";
      case "badge":
        return "border-cs-amber/30";
      case "quiz":
        return "border-cs-aqua/30";
      case "chat":
        return "border-cs-primary/30";
      default:
        return "border-cs-line";
    }
  };

  return (
    <div className="glass-card p-6">
      <h3 className="text-lg font-semibold text-cs-text mb-6">ประวัติกิจกรรมล่าสุด</h3>
      
      <div className="relative border-l border-cs-line ml-4 space-y-6">
        {activities.map((activity, idx) => (
          <div key={idx} className="relative pl-6">
            {/* Timeline dot */}
            <div 
              className={`absolute -left-[17px] top-1 h-8 w-8 rounded-full border-2 flex items-center justify-center ${getBgColor(activity.type)} bg-cs-surface`}
            >
              {getIcon(activity.type)}
            </div>
            
            {/* Content */}
            <div className="ml-2 rounded-2xl bg-cs-bg p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                <span className="text-sm font-semibold text-cs-text">
                  {activity.description}
                </span>
                <span className="text-xs text-cs-mute whitespace-nowrap">
                  {new Date(activity.date).toLocaleString("th-TH", {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              
              {activity.details && (
                <p className="text-sm text-cs-dim leading-relaxed">
                  {activity.details}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
