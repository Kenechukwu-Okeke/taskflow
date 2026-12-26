import { useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { LogOut, Plus } from 'lucide-react';
import Button from '../components/Button';
import Logo from '../components/Logo';
import ListCard from '../components/ListCard';
import { useTaskLists } from '../hooks/useTaskLists';
import { DndContext, DragEndEvent, DragOverEvent, DragStartEvent, closestCorners, pointerWithin } from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { motion } from 'framer-motion';

interface Task {
  id: string;
  title: string;
  completed: boolean;
  order: number;
  listId: string;
  priority: 'low' | 'medium' | 'high';
  deadline?: string;
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const { 
    lists, 
    isLoading: isTasksLoading, 
    addList, 
    deleteList, 
    addTask, 
    updateTask, 
    deleteTask,
    moveTasks,
    setLists 
  } = useTaskLists();
  
  const [isLoading, setIsLoading] = useState(false);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  // Lists as they were when the drag started, to find what changed on drop.
  const listsBeforeDrag = useRef(lists);

  const handleAddList = async () => {
    const title = prompt('Enter list title:');
    if (!title) return;
    await addList(title);
  };

  const handleAddTask = async (listId: string, data: { 
    title: string; 
    priority: 'low' | 'medium' | 'high';
    deadline?: string;
  }) => {
    await addTask(listId, data.title, data.priority, data.deadline);
  };

  const findListContainingTask = (taskId: string) => {
    return lists.find(list => list.tasks.some(task => task.id === taskId));
  };

  const findTask = (taskId: string) => {
    for (const list of lists) {
      const task = list.tasks.find(t => t.id === taskId);
      if (task) return task;
    }
    return null;
  };

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const task = findTask(active.id as string);
    if (task) {
      listsBeforeDrag.current = lists;
      setActiveTask(task);
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over || !activeTask) return;

    const activeList = findListContainingTask(active.id as string);
    const overList = lists.find(list => {
      if (list.id === over.id) return true;
      return list.tasks.some(task => task.id === over.id);
    });

    if (!activeList || !overList || activeList.id === overList.id) return;

    setLists(lists.map(list => {
      // Remove from old list
      if (list.id === activeList.id) {
        return {
          ...list,
          tasks: list.tasks.filter(task => task.id !== active.id)
        };
      }
      // Add to new list
      if (list.id === overList.id) {
        const overTask = list.tasks.find(task => task.id === over.id);
        const updatedTasks = [...list.tasks];
        const insertIndex = overTask 
          ? updatedTasks.indexOf(overTask)
          : updatedTasks.length;

        updatedTasks.splice(insertIndex, 0, {
          ...activeTask,
          listId: overList.id,
          order: insertIndex
        });

        return {
          ...list,
          tasks: updatedTasks.map((task, index) => ({
            ...task,
            order: index
          }))
        };
      }
      return list;
    }));
  };

  const handleDragCancel = () => {
    setLists(listsBeforeDrag.current);
    setActiveTask(null);
  };

  // handleDragOver has already moved the task into the list it is dropped on.
  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || !activeTask) {
      handleDragCancel();
      return;
    }
    setActiveTask(null);

    const newLists = lists.map(list => {
      const from = list.tasks.findIndex(task => task.id === active.id);
      if (from === -1) {
        return { ...list, tasks: list.tasks.map((task, order) => ({ ...task, order })) };
      }
      const to = list.tasks.findIndex(task => task.id === over.id);
      const tasks = to === -1 ? list.tasks : arrayMove(list.tasks, from, to);
      return {
        ...list,
        tasks: tasks.map((task, order) => ({ ...task, listId: list.id, order }))
      };
    });
    setLists(newLists);

    const before = new Map(
      listsBeforeDrag.current.flatMap(list =>
        list.tasks.map(task => [task.id, { listId: list.id, order: task.order }] as const)
      )
    );
    const changes = newLists.flatMap(list =>
      list.tasks
        .filter(task => {
          const old = before.get(task.id);
          return old?.listId !== list.id || old.order !== task.order;
        })
        .map(task => ({ id: task.id, listId: list.id, order: task.order }))
    );
    if (changes.length) await moveTasks(changes);
  };

  const handleLogout = async () => {
    setIsLoading(true);
    try {
      await logout();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-indigo-900">
      <header className="bg-gray-900/50 shadow-lg backdrop-blur-sm sticky top-0 z-10 border-b border-gray-700/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <h1>
                <Logo size="sm" />
              </h1>
            </div>
            <div className="flex items-center space-x-4">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-fuchsia-500 font-semibold uppercase"
              >
                {user?.name?.charAt(0)}
              </span>
              <span className="hidden text-gray-300 sm:inline">Welcome, {user?.name}!</span>
              <Button
                variant="ghost"
                onClick={handleLogout}
                isLoading={isLoading}
                className="flex items-center space-x-2"
              >
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-xl font-semibold text-white flex items-center space-x-2">
            <span>Your Lists</span>
            <span className="text-sm text-gray-400">({lists.length})</span>
          </h2>
          <Button onClick={handleAddList} className="flex items-center space-x-2">
            <Plus className="h-4 w-4" />
            <span>Add List</span>
          </Button>
        </div>

        <DndContext
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
          collisionDetection={closestCorners}
        >
          <motion.div 
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            layout
          >
            {lists.map((list) => (
              <ListCard
                key={list.id}
                id={list.id}
                title={list.title}
                tasks={list.tasks}
                onAddTask={(data) => handleAddTask(list.id, data)}
                onDeleteList={() => deleteList(list.id)}
                onTaskComplete={(taskId) => 
                  updateTask(taskId, { completed: !list.tasks.find(t => t.id === taskId)?.completed })
                }
                onTaskDelete={deleteTask}
              />
            ))}
          </motion.div>
        </DndContext>

        {lists.length === 0 && !isTasksLoading && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto max-w-lg rounded-3xl border-2 border-dashed border-indigo-400/30 bg-gray-900/40 px-6 py-12 text-center"
          >
            <p className="text-gray-400 mb-4">No lists yet. Create your first list to get started!</p>
            <Button onClick={handleAddList} className="flex items-center space-x-2 mx-auto">
              <Plus className="h-4 w-4" />
              <span>Add Your First List</span>
            </Button>
          </motion.div>
        )}
      </main>
    </div>
  );
}