'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { adminFetchStats, adminFetchContent } from '@/lib/api';
import { getToken } from '@/lib/auth';
import { Content } from '@/components/ContentCard';
import { FiFilm, FiTv, FiEye, FiEyeOff, FiUpload, FiLoader, FiMail } from 'react-icons/fi';

interface Stats {
  total: number;
  movies: number;
  series: number;
  published: number;
  unpublished: number;
  unreadMessages: number;
}

export default function DashboardPage() {
  const [stats,   setStats]   = useState<Stats | null>(null);
  const [recent,  setRecent]  = useState<Content[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getToken()!;
    Promise.all([adminFetchStats(token), adminFetchContent(token)])
      .then(([s, content]) => {
        setStats(s);
        setRecent((content as Content[]).slice(0, 5));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <FiLoader className="animate-spin text-[#F5AE19]" size={32} />
      </div>
    );
  }

  const cards = [
    { label: 'Total Content', value: stats?.total ?? 0,          icon: FiFilm,   color: '',   href: '/admin/manage' },
    { label: 'Movies',        value: stats?.movies ?? 0,         icon: FiFilm,   color: '', href: '/admin/manage' },
    { label: 'Series',        value: stats?.series ?? 0,         icon: FiTv,     color: '', href: '/admin/manage' },
    { label: 'Published',     value: stats?.published ?? 0,      icon: FiEye,    color: '', href: '/admin/manage' },
    { label: 'Unpublished',   value: stats?.unpublished ?? 0,    icon: FiEyeOff, color: '',       href: '/admin/manage' },
    { label: 'Unread Messages', value: stats?.unreadMessages ?? 0, icon: FiMail, color: '',    href: '/admin/messages' },
  ];

  return (
    <div className="p-6 md:p-10 max-w-5xl">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Admin Studio</p>
          <h1 className="section-title text-white text-4xl md:text-5xl">Dashboard</h1>
          <p className="text-[#A8ADB7] text-sm mt-2">
            Welcome back · {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
        <Link
          href="/admin/upload"
          className="flex items-center gap-2 bg-[#F5AE19] hover:bg-[#D99A13] text-[#080A0E] px-4 py-2 rounded-lg text-sm font-semibold transition-colors"
        >
          <FiUpload size={15} /> Upload Content
        </Link>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-10">
        {cards.map(({ label, value, icon: Icon, color, href }) => (
          <Link key={label} href={href} className={`group relative overflow-hidden rounded-2xl p-4 bg-[#11151C] ring-1 ring-white/[0.06] hover:ring-[#F5AE19]/40 transition-all hover:-translate-y-0.5 ${color}`}>
            <span className="w-9 h-9 mb-3 rounded-xl bg-[#F5AE19]/10 ring-1 ring-[#F5AE19]/25 flex items-center justify-center text-[#F5AE19]">
              <Icon size={17} />
            </span>
            <p className="text-2xl font-black text-white tracking-tight">{value}</p>
            <p className="text-[#A8ADB7] text-[11px] font-semibold uppercase tracking-[0.1em] mt-1">{label}</p>
          </Link>
        ))}
      </div>

      {/* Recent uploads */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-white font-semibold">Recent Uploads</h2>
          <Link href="/admin/manage" className="text-[#F5AE19] text-xs hover:underline">
            View all →
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="text-center py-12 text-[#5d636e] border border-white/[0.08] rounded-xl">
            No content yet.{' '}
            <Link href="/admin/upload" className="text-[#F5AE19] hover:underline">
              Upload now
            </Link>
          </div>
        ) : (
          <div className="border border-white/[0.08] rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] text-[#7d838f] text-xs uppercase tracking-wide">
                  <th className="text-left px-4 py-3">Title</th>
                  <th className="text-left px-4 py-3 hidden md:table-cell">Type</th>
                  <th className="text-left px-4 py-3 hidden md:table-cell">Category</th>
                  <th className="text-left px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((c) => (
                  <tr key={c._id} className="border-b border-white/[0.06] hover:bg-white/[0.02] transition-colors">
                    <td className="px-4 py-3 text-white font-medium truncate max-w-[180px]">{c.title}</td>
                    <td className="px-4 py-3 text-[#A8ADB7] hidden md:table-cell capitalize">{c.type}</td>
                    <td className="px-4 py-3 text-[#A8ADB7] hidden md:table-cell">{c.category}</td>
                    <td className="px-4 py-3">
                      <span className={`text-[11px] px-2 py-1 rounded-full font-semibold ${
                        c.isPublished
                          ? 'bg-green-500/15 text-green-400'
                          : 'bg-yellow-500/15 text-yellow-400'
                      }`}>
                        {c.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
