import { motion } from 'framer-motion';
import { CalendarClock, CheckCircle2, Circle, GripVertical } from 'lucide-react';
import Logo from './Logo';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

// Decorative preview of a board, shown beside the form on wide screens.
const columns = [
  {
    title: 'To do',
    accent: 'bg-indigo-400',
    tilt: '-rotate-3',
    tasks: ['Sketch the idea', 'Plan the week'],
  },
  {
    title: 'Doing',
    accent: 'bg-fuchsia-400',
    tilt: 'rotate-2 translate-y-6',
    tasks: ['Build the board'],
  },
  {
    title: 'Done',
    accent: 'bg-emerald-400',
    tilt: '-rotate-1 translate-y-2',
    tasks: ['Name the project', 'Invite ideas'],
  },
];

const features = [
  { icon: GripVertical, text: 'Drag and drop' },
  { icon: CalendarClock, text: 'Deadlines' },
  { icon: CheckCircle2, text: 'Priorities' },
];

export default function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-gray-950">
      <div className="pointer-events-none absolute -left-32 -top-32 h-[30rem] w-[30rem] rounded-full bg-indigo-600/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 right-0 h-[32rem] w-[32rem] rounded-full bg-fuchsia-600/20 blur-3xl" />
      <div className="dot-grid pointer-events-none absolute inset-0" />

      <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-16 px-4 py-10 lg:grid-cols-2">
        <section className="hidden lg:block">
          <Logo size="lg" />
          <h1 className="mt-8 text-4xl font-bold leading-tight">
            Turn a busy head into
            <span className="block text-indigo-300">a clear board.</span>
          </h1>
          <p className="mt-4 max-w-md text-gray-400">
            Make lists, set priorities and move work along until it is done.
          </p>

          <div className="mt-10 grid max-w-lg grid-cols-3 gap-4" aria-hidden="true">
            {columns.map((column, index) => (
              <motion.div
                key={column.title}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 * index, duration: 0.5 }}
              >
                <div className={`rounded-2xl border border-white/10 bg-white/5 p-3 shadow-xl backdrop-blur ${column.tilt}`}>
                  <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-300">
                    <span className={`h-2 w-2 rounded-full ${column.accent}`} />
                    {column.title}
                  </div>
                  {column.tasks.map((task) => (
                    <div key={task} className="mb-2 flex items-start gap-2 rounded-lg bg-gray-900/80 p-2 text-xs text-gray-300">
                      {column.title === 'Done' ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-gray-600" />
                      )}
                      <span>{task}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            ))}
          </div>

          <ul className="mt-14 flex gap-6 text-sm text-gray-400">
            {features.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-indigo-400" />
                {text}
              </li>
            ))}
          </ul>
        </section>

        <motion.main
          className="mx-auto w-full max-w-md"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div className="mb-6 text-center lg:hidden">
            <Logo />
          </div>
          <div className="rounded-3xl bg-gradient-to-br from-indigo-500/60 via-white/10 to-fuchsia-500/60 p-px shadow-2xl">
            <div className="rounded-3xl bg-gray-900/95 p-8 sm:p-10">
              <h2 className="text-3xl font-bold">{title}</h2>
              <p className="mt-2 text-gray-400">{subtitle}</p>
              {children}
            </div>
          </div>
        </motion.main>
      </div>
    </div>
  );
}
