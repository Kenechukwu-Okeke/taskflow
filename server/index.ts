import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Prisma, PrismaClient } from '@prisma/client';

dotenv.config();

const prisma = new PrismaClient();
const app = express();

app.use(cors());
app.use(express.json());

// Schemas
const userSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6)
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string()
});

const listSchema = z.object({
  title: z.string().min(1),
  order: z.number().int()
});

const taskSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  deadline: z.string().optional(),
  order: z.number().int()
});

// PATCH accepts only these fields. No defaults, so omitted fields stay unchanged.
const taskUpdateSchema = z.object({
  title: z.string().min(1),
  description: z.string().nullable(),
  completed: z.boolean(),
  priority: z.enum(['low', 'medium', 'high']),
  deadline: z.string().refine((value) => !Number.isNaN(Date.parse(value))),
  order: z.number().int(),
  listId: z.string()
}).partial();

// A database outage is the server's fault, so it must not be reported as bad input.
const isDatabaseUnavailable = (error: unknown) =>
  error instanceof Prisma.PrismaClientInitializationError ||
  error instanceof Prisma.PrismaClientUnknownRequestError ||
  (error instanceof Prisma.PrismaClientKnownRequestError &&
    ['P1001', 'P1002', 'P1008', 'P1017', 'P2024'].includes(error.code));

const fail = (res: express.Response, error: unknown, status: number, message: string) =>
  isDatabaseUnavailable(error)
    ? res.status(503).json({ error: 'Service temporarily unavailable' })
    : res.status(status).json({ error: message });

// Health Routes
// Used by the load balancer. It must not query the database, so that a
// database outage does not make Auto Scaling replace healthy servers.
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Database check, for monitoring and troubleshooting.
app.get('/health/db', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok' });
  } catch (error) {
    console.error('Database health check failed:', error);
    res.status(503).json({ status: 'unavailable' });
  }
});

// Middleware
const authenticateToken = (req: any, res: any, next: any) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  jwt.verify(token, process.env.JWT_SECRET!, (err: any, decoded: any) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    req.userId = decoded.userId;
    next();
  });
};

// Auth Routes
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = userSchema.parse(req.body);
    
    const existingUser = await prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      return res.status(400).json({ error: 'Email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword
      }
    });

    const token = jwt.sign(
      { userId: user.id },
      process.env.JWT_SECRET!,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    fail(res, error, 400, 'Invalid input data');
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    
    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { userId: user.id },
      process.env.JWT_SECRET!,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    fail(res, error, 400, 'Invalid input data');
  }
});

// Lists Routes
app.get('/api/lists', authenticateToken, async (req: any, res) => {
  try {
    const lists = await prisma.list.findMany({
      where: {
        userId: req.userId
      },
      include: {
        tasks: {
          orderBy: {
            order: 'asc'
          }
        }
      },
      orderBy: {
        order: 'asc'
      }
    });

    res.json(lists);
  } catch (error) {
    fail(res, error, 500, 'Failed to fetch lists');
  }
});

app.post('/api/lists', authenticateToken, async (req: any, res) => {
  try {
    const { title, order } = listSchema.parse(req.body);
    const list = await prisma.list.create({
      data: {
        title,
        order,
        userId: req.userId
      },
      include: {
        tasks: true
      }
    });
    
    res.json(list);
  } catch (error) {
    fail(res, error, 400, 'Invalid input data');
  }
});

app.delete('/api/lists/:id', authenticateToken, async (req: any, res) => {
  try {
    const list = await prisma.list.deleteMany({
      where: {
        id: req.params.id,
        userId: req.userId
      }
    });

    if (!list.count) {
      return res.status(404).json({ error: 'List not found' });
    }

    res.json({ message: 'List deleted successfully' });
  } catch (error) {
    fail(res, error, 500, 'Failed to delete list');
  }
});

// Tasks Routes
app.post('/api/lists/:listId/tasks', authenticateToken, async (req: any, res) => {
  try {
    const { title, description, priority, deadline, order } = taskSchema.parse(req.body);
    
    const list = await prisma.list.findFirst({
      where: {
        id: req.params.listId,
        userId: req.userId
      }
    });

    if (!list) {
      return res.status(404).json({ error: 'List not found' });
    }

    const task = await prisma.task.create({
      data: {
        title,
        description,
        priority: priority || 'medium',
        deadline: deadline ? new Date(deadline) : undefined,
        order,
        listId: req.params.listId
      }
    });

    res.json(task);
  } catch (error) {
    console.error('Task creation error:', error);
    fail(res, error, 400, 'Invalid input data');
  }
});

app.patch('/api/tasks/:id', authenticateToken, async (req: any, res) => {
  try {
    const updates = taskUpdateSchema.parse(req.body);

    const task = await prisma.task.findFirst({
      where: {
        id: req.params.id,
        list: {
          userId: req.userId
        }
      }
    });

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    // A task may only be moved to a list owned by the same user.
    if (updates.listId) {
      const targetList = await prisma.list.findFirst({
        where: { id: updates.listId, userId: req.userId }
      });

      if (!targetList) {
        return res.status(404).json({ error: 'List not found' });
      }
    }

    const updatedTask = await prisma.task.update({
      where: {
        id: req.params.id
      },
      data: {
        ...updates,
        deadline: updates.deadline ? new Date(updates.deadline) : undefined
      }
    });

    res.json(updatedTask);
  } catch (error) {
    console.error('Task update error:', error);
    fail(res, error, 400, 'Invalid input data');
  }
});

app.delete('/api/tasks/:id', authenticateToken, async (req: any, res) => {
  try {
    const task = await prisma.task.deleteMany({
      where: {
        id: req.params.id,
        list: {
          userId: req.userId
        }
      }
    });

    if (!task.count) {
      return res.status(404).json({ error: 'Task not found' });
    }

    res.json({ message: 'Task deleted successfully' });
  } catch (error) {
    fail(res, error, 500, 'Failed to delete task');
  }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});