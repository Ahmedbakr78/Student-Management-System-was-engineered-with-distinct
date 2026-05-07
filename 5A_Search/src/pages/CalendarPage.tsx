/**
 * @fileoverview Calendar page — monthly grid, events & task deadlines, upcoming timeline.
 */
import { useState, useMemo } from 'react';
import { useCalendarStore, EVENT_CATEGORIES, type EventCategory, type CalendarEvent } from '../store/calendarStore';
import { useTodoStore, PRIORITY_CONFIG } from '../store/todoStore';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function getDaysInMonth(year: number, month: number): Date[] {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  let startOffset = firstDay.getDay() - 1;
  if (startOffset < 0) startOffset = 6;
  const days: Date[] = [];
  for (let i = startOffset - 1; i >= 0; i--) days.push(new Date(year, month, -i));
  for (let d = 1; d <= lastDay.getDate(); d++) days.push(new Date(year, month, d));
  while (days.length < 42) days.push(new Date(year, month + 1, days.length - lastDay.getDate() - startOffset + 1));
  return days;
}

function dateToISO(d: Date): string { return d.toISOString().split('T')[0]; }
function isToday(d: Date): boolean { const t = new Date(); return d.getDate() === t.getDate() && d.getMonth() === t.getMonth() && d.getFullYear() === t.getFullYear(); }

export default function CalendarPage() {
  const { events, selectedDate, currentMonth, currentYear, addEvent, updateEvent, deleteEvent, setSelectedDate, navigateMonth, goToToday } = useCalendarStore();
  const { todos } = useTodoStore();

  const [showNewForm, setShowNewForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('09:00');
  const [newCategory, setNewCategory] = useState<EventCategory>('Lecture');
  const [newDesc, setNewDesc] = useState('');

  const calendarDays = useMemo(() => getDaysInMonth(currentYear, currentMonth), [currentYear, currentMonth]);

  // Merge events and tasks with due dates
  const mixedItemsOnDate = useMemo(() => {
    if (!selectedDate) return [];
    const evts = events.filter((e) => e.date === selectedDate).map(e => ({ ...e, type: 'event' as const }));
    const tsks = todos.filter(t => t.dueDate === selectedDate && t.status !== 'archived').map(t => ({
      id: t.id, title: t.title, time: '23:59', category: 'Task' as const, description: t.description,
      priority: t.priority, status: t.status, type: 'task' as const
    }));
    return [...evts, ...tsks].sort((a, b) => a.time.localeCompare(b.time));
  }, [events, todos, selectedDate]);

  const upcomingItems = useMemo(() => {
    const today = dateToISO(new Date());
    const next14 = dateToISO(new Date(Date.now() + 14 * 24 * 60 * 60 * 1000));
    
    const evts = events.filter(e => e.date >= today && e.date <= next14).map(e => ({ ...e, type: 'event' as const }));
    const tsks = todos.filter(t => t.dueDate && t.dueDate >= today && t.dueDate <= next14 && t.status !== 'archived' && t.status !== 'done').map(t => ({
      id: t.id, title: t.title, date: t.dueDate!, time: '23:59', category: 'Task' as const,
      priority: t.priority, type: 'task' as const
    }));
    
    return [...evts, ...tsks].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  }, [events, todos]);

  const getCatConfig = (cat: string) => EVENT_CATEGORIES.find((c) => c.id === cat) ?? EVENT_CATEGORIES[5];

  const handleCreate = () => {
    if (!newTitle.trim() || !selectedDate) return;
    addEvent({ title: newTitle.trim(), date: selectedDate, time: newTime, category: newCategory, description: newDesc.trim() });
    setNewTitle(''); setNewTime('09:00'); setNewCategory('Lecture'); setNewDesc(''); setShowNewForm(false);
  };

  const handleSaveEdit = () => {
    if (!editingEvent) return;
    updateEvent(editingEvent.id, { title: editingEvent.title, date: editingEvent.date, time: editingEvent.time, category: editingEvent.category, description: editingEvent.description });
    setEditingEvent(null);
  };

  return (
    <div className="max-w-6xl fade-in flex flex-col h-[calc(100vh-4rem)]">
      <div className="flex items-start justify-between mb-6 flex-shrink-0">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Calendar</h1>
          <p className="text-[#666] text-sm mt-1">Events & Task Deadlines</p>
        </div>
        <button className="btn-secondary text-xs py-2 px-4" onClick={goToToday}>Today</button>
      </div>

      <div className="grid lg:grid-cols-[1fr_320px] gap-6 flex-1 min-h-0">
        <div className="card p-5 flex flex-col h-full overflow-hidden">
          <div className="flex items-center justify-between mb-4 flex-shrink-0">
            <button onClick={() => navigateMonth(-1)} className="text-[#999] hover:text-black text-lg px-2">←</button>
            <div className="text-sm font-semibold tracking-[0.05em] uppercase">{MONTHS[currentMonth]} {currentYear}</div>
            <button onClick={() => navigateMonth(1)} className="text-[#999] hover:text-black text-lg px-2">→</button>
          </div>
          <div className="grid grid-cols-7 mb-2 flex-shrink-0">
            {DAYS.map((d) => <div key={d} className="text-center text-[10px] font-medium tracking-[0.08em] uppercase text-[#999] py-2">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 flex-1 min-h-0 border-t border-l border-[#F5F5F5]">
            {calendarDays.map((day, i) => {
              const iso = dateToISO(day);
              const isCur = day.getMonth() === currentMonth;
              const isSel = selectedDate === iso;
              const dEvts = events.filter(e => e.date === iso);
              const dTsks = todos.filter(t => t.dueDate === iso && t.status !== 'archived');
              
              return (
                <button key={i} onClick={() => setSelectedDate(iso)}
                  className={`relative flex flex-col p-1 border-r border-b border-[#F5F5F5] transition-all hover:bg-[#FAFAFA] ${!isCur ? 'bg-[#FAFAFA] text-[#CCC]' : 'bg-white'} ${isSel ? 'ring-inset ring-2 ring-black z-10' : ''}`}
                >
                  <span className={`text-[10px] font-medium self-end mr-1 mt-1 ${isToday(day) && !isSel ? 'bg-black text-white px-1.5 py-0.5 rounded-full' : ''}`}>{day.getDate()}</span>
                  <div className="flex-1 w-full overflow-y-auto mt-1 space-y-1">
                    {dEvts.map(e => (
                      <div key={e.id} className="text-[8px] truncate px-1 text-left w-full border-l-2" style={{ borderColor: getCatConfig(e.category).color, background: getCatConfig(e.category).bg, color: '#333' }}>{e.time} {e.title}</div>
                    ))}
                    {dTsks.map(t => (
                      <div key={t.id} className={`text-[8px] truncate px-1 text-left w-full border border-dashed border-[#CCC] ${t.status === 'done' ? 'line-through text-[#999]' : 'text-black'}`}>[X] {t.title}</div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-4 h-full overflow-y-auto pr-2">
          {/* Selected Date */}
          <div className="card flex-shrink-0">
            <div className="flex items-center justify-between mb-4">
              <div className="text-[10px] font-medium tracking-[0.1em] uppercase text-[#999]">{selectedDate ? new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }) : 'Select a date'}</div>
              {selectedDate && <button className="text-xs text-[#666] hover:text-black" onClick={() => setShowNewForm(true)}>+ Add</button>}
            </div>
            {!selectedDate ? <div className="text-xs text-[#999] py-8 text-center">Click a date</div> : mixedItemsOnDate.length === 0 ? <div className="text-xs text-[#999] py-8 text-center">No items.</div> : (
              <div className="space-y-2">
                {mixedItemsOnDate.map((item: any) => {
                  if (item.type === 'task') {
                    const pCfg = PRIORITY_CONFIG[item.priority as Priority];
                    return (
                      <div key={item.id} className="flex items-start gap-3 p-2 -mx-2 hover:bg-[#F5F5F5]">
                        <div className="text-xs mt-0.5">[X]</div>
                        <div className="flex-1 min-w-0">
                          <div className={`text-sm font-medium line-clamp-1 ${item.status === 'done' ? 'line-through text-[#999]' : ''}`}>{item.title}</div>
                          <div className="text-[9px] mt-1 flex gap-2"><span style={{ color: pCfg.color }}>{pCfg.label} Priority</span><span className="text-[#999]">Deadline</span></div>
                        </div>
                      </div>
                    );
                  }
                  const cCfg = getCatConfig(item.category);
                  return (
                    <div key={item.id} className="flex items-start gap-3 group cursor-pointer p-2 -mx-2 hover:bg-[#F5F5F5]" onClick={() => setEditingEvent({ ...item })}>
                      <div className="w-1 h-8 mt-0.5" style={{ background: cCfg.color }} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium line-clamp-1">{item.title}</div>
                        <div className="text-[10px] text-[#999] flex items-center gap-2 mt-0.5"><span>{item.time}</span><span className="px-1.5" style={{ background: cCfg.bg, color: cCfg.color }}>{item.category}</span></div>
                      </div>
                      <button onClick={(e) => { e.stopPropagation(); deleteEvent(item.id); }} className="text-xs text-[#999] hover:text-[#9B1C1C] opacity-0 group-hover:opacity-100">×</button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Timeline */}
          <div className="card flex-1 overflow-y-auto">
            <div className="text-[10px] font-medium tracking-[0.1em] uppercase text-[#999] mb-4 sticky top-0 bg-white z-10 pb-2 border-b border-[#E5E5E5]">Timeline (Next 14 Days)</div>
            {upcomingItems.length === 0 ? <div className="text-xs text-[#999] py-4 text-center">Nothing upcoming</div> : (
              <div className="space-y-4 pt-2 relative before:absolute before:inset-0 before:ml-[5px] before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-[#E5E5E5] before:to-transparent">
                {upcomingItems.map((item: any) => {
                  const isTask = item.type === 'task';
                  const cCfg = isTask ? { color: '#000', bg: '#FAFAFA' } : getCatConfig(item.category);
                  const dateStr = new Date(item.date + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
                  return (
                    <div key={item.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group">
                      <div className="flex items-center justify-center w-3 h-3 rounded-full border-2 border-white bg-black shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2" style={{ background: cCfg.color }} />
                      <div className="w-[calc(100%-2rem)] md:w-[calc(50%-1.5rem)] card p-3 hover:border-black transition-colors">
                        <div className="flex justify-between items-start mb-1">
                          <span className="text-[9px] font-bold uppercase tracking-widest text-[#999]">{dateStr} {isTask ? '' : item.time}</span>
                          <span className="text-[8px] px-1.5 py-0.5 font-medium" style={{ background: cCfg.bg, color: cCfg.color }}>{item.category}</span>
                        </div>
                        <div className={`text-xs font-medium ${isTask ? 'text-[#1E3A5F]' : ''}`}>{isTask ? '[X] ' : ''}{item.title}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {showNewForm && selectedDate && (
        <div className="fixed inset-0 bg-black/20 z-50 flex items-center justify-center p-4" onClick={() => setShowNewForm(false)}>
          <div className="bg-white border border-[#E5E5E5] w-full max-w-sm p-6 slide-up" onClick={e=>e.stopPropagation()}>
            <div className="text-[10px] tracking-[0.1em] uppercase text-[#999] mb-4">New Event</div>
            <input type="text" placeholder="Title" value={newTitle} onChange={e=>setNewTitle(e.target.value)} className="w-full mb-3 text-sm" autoFocus />
            <input type="time" value={newTime} onChange={e=>setNewTime(e.target.value)} className="w-full mb-3 text-sm" />
            <select value={newCategory} onChange={e=>setNewCategory(e.target.value as EventCategory)} className="w-full mb-3 text-sm p-2 border border-[#E5E5E5]">
              {EVENT_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.id}</option>)}
            </select>
            <textarea placeholder="Description" value={newDesc} onChange={e=>setNewDesc(e.target.value)} rows={2} className="w-full mb-4 text-sm resize-none" />
            <div className="flex gap-2"><button className="btn-secondary text-xs py-2 flex-1" onClick={()=>setShowNewForm(false)}>Cancel</button><button className="btn-primary text-xs py-2 flex-1" onClick={handleCreate} disabled={!newTitle.trim()}>Save</button></div>
          </div>
        </div>
      )}
      {editingEvent && (
        <div className="fixed inset-0 bg-black/20 z-50 flex items-center justify-center p-4" onClick={() => setEditingEvent(null)}>
          <div className="bg-white border border-[#E5E5E5] w-full max-w-sm p-6 slide-up" onClick={e=>e.stopPropagation()}>
            <div className="text-[10px] tracking-[0.1em] uppercase text-[#999] mb-4">Edit Event</div>
            <input type="text" value={editingEvent.title} onChange={e=>setEditingEvent({...editingEvent, title: e.target.value})} className="w-full mb-3 text-sm" autoFocus />
            <input type="date" value={editingEvent.date} onChange={e=>setEditingEvent({...editingEvent, date: e.target.value})} className="w-full mb-3 text-sm" />
            <input type="time" value={editingEvent.time} onChange={e=>setEditingEvent({...editingEvent, time: e.target.value})} className="w-full mb-3 text-sm" />
            <select value={editingEvent.category} onChange={e=>setEditingEvent({...editingEvent, category: e.target.value as EventCategory})} className="w-full mb-3 text-sm p-2 border border-[#E5E5E5]">
              {EVENT_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.id}</option>)}
            </select>
            <textarea value={editingEvent.description} onChange={e=>setEditingEvent({...editingEvent, description: e.target.value})} rows={2} className="w-full mb-4 text-sm resize-none" />
            <div className="flex gap-2"><button className="btn-secondary text-xs py-2 flex-1" onClick={()=>setEditingEvent(null)}>Cancel</button><button className="btn-primary text-xs py-2 flex-1" onClick={handleSaveEdit} disabled={!editingEvent.title.trim()}>Update</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
