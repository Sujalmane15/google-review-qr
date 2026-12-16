import fs from "fs/promises";
import path from "path";
import os from "os";
import crypto from "crypto";
import {
  Business,
  PublicBusinessSummary,
  BusinessCategory,
  ParentCategory,
  Subcategory,
  User,
  BusinessAuditLog,
} from "@/types";
import { StorageAdapter } from "./adapter";
import {
  INITIAL_PARENT_CATEGORIES,
  INITIAL_SUBCATEGORIES,
  INITIAL_CATEGORIES,
} from "@/lib/categories";

export const SEED_USERS: User[] = [
  {
    id: "user-admin-default",
    email: "admin@rmsolution.com",
    name: "RMSolution Admin",
    role: "admin",
    companyName: "RMSolution Tech",
    passwordHash: "$2b$12$ZkuBmwREUPv3HmBiKzCJkOb6Ng/WZccI/nF6y3PKzt2ugUy3LQyUa", // Admin@RMSolution2026!
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "client-rmsolution-id",
    email: "client@rmsolution.com",
    name: "RMSolution Tech Client",
    role: "client",
    companyName: "RMSolution Tech",
    passwordHash: "$2b$12$WP8CoFmlVTsLo5BGWshQTuPSsNNzF6C89gQO1FyIfAqdB9VjZ4lZm", // RMSolution@2026!
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "client-kartik-id",
    email: "kartik@restaurant.com",
    name: "Kartik Restaurant & Bar Owner",
    role: "client",
    companyName: "Kartik Restaurant & Bar",
    passwordHash: "$2b$12$exQec3nmzaEGwBSQtlQTVe12kOJl4SDrjJrLPOCG3fxdma/SCCwQW", // Kartik@2026!
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export const SEED_BUSINESSES: Business[] = [
  {
    id: "rmsolution-default-id",
    clientId: "client-rmsolution-id",
    clientName: "RMSolution Platform Provider",
    name: "RMSolution Tech",
    slug: "rmsolution-tech",
    parentCategoryId: "pcat-technology",
    parentCategoryName: "Information Technology",
    subcategoryId: "cat-it-tech",
    subcategoryName: "IT Company",
    categoryId: "cat-it-tech",
    categoryName: "IT & Technology Companies",
    reviewQuestion: "What did you appreciate about our IT & technology delivery?",
    googleReviewUrl: "https://g.page/r/CdT-R2IpVtpnEBM/review",
    description: "Website, Mobile App & Enterprise Software Development services.",
    accentColor: "#16a34a",
    isPlatformProvider: true,
    customServices: [
      "Technical Expertise",
      "Code Quality",
      "Communication",
      "Project Delivery",
      "Web Development",
      "App Development",
      "Technical Support",
    ],
    status: "active",
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "rmsolution-legacy-id",
    clientId: "client-rmsolution-id",
    clientName: "RMSolution Platform Provider",
    name: "RMSolution Tech",
    slug: "rmsolution",
    parentCategoryId: "pcat-technology",
    parentCategoryName: "Information Technology",
    subcategoryId: "cat-it-tech",
    subcategoryName: "IT Company",
    categoryId: "cat-it-tech",
    categoryName: "IT & Technology Companies",
    reviewQuestion: "What did you appreciate about our IT & technology delivery?",
    googleReviewUrl: "https://g.page/r/CdT-R2IpVtpnEBM/review",
    description: "Website, App & Software Development services.",
    accentColor: "#16a34a",
    isPlatformProvider: true,
    customServices: [
      "Technical Expertise",
      "Code Quality",
      "Communication",
      "Project Delivery",
      "Web Development",
      "App Development",
      "Technical Support",
    ],
    status: "active",
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "kartik-default-id",
    clientId: "client-kartik-id",
    clientName: "Kartik Restaurant & Bar Owner",
    name: "Kartik Restaurant & Bar",
    slug: "kartik-restaurant-bar",
    parentCategoryId: "pcat-hospitality",
    parentCategoryName: "Hospitality",
    subcategoryId: "sub-restaurant-bar",
    subcategoryName: "Restaurant",
    categoryId: "sub-restaurant-bar",
    categoryName: "Restaurant",
    reviewQuestion: "What did you enjoy about your dining experience?",
    googleReviewUrl: "https://g.page/r/CZk4sitKj1QqEBM/review",
    description: "Authentic multicuisine dining, warm hospitality, and memorable moments.",
    accentColor: "#16a34a",
    isPlatformProvider: false,
    customServices: [
      "Food Quality & Taste",
      "Drinks & Cocktails",
      "Ambience & Music",
      "Staff Behaviour",
      "Quick Service",
      "Hygiene & Cleanliness",
    ],
    status: "active",
    isActive: true,
    createdAt: "2026-10-16T15:15:11.061Z",
    updatedAt: new Date().toISOString(),
  },
];

export const SEED_BUSINESS = SEED_BUSINESSES[0];

// In-memory fallback maps for serverless runtime
const memoryUsers = new Map<string, User>();
SEED_USERS.forEach((u) => memoryUsers.set(u.id, u));

const memoryParentCategories = new Map<string, ParentCategory>();
INITIAL_PARENT_CATEGORIES.forEach((p) => memoryParentCategories.set(p.id, p));

const memorySubcategories = new Map<string, Subcategory>();
INITIAL_SUBCATEGORIES.forEach((s) => memorySubcategories.set(s.id, s));

const memoryBusinesses = new Map<string, Business>();
SEED_BUSINESSES.forEach((b) => memoryBusinesses.set(b.id, b));

const memoryAuditLogs: BusinessAuditLog[] = [];

export class JsonStorageAdapter implements StorageAdapter {
  private baseDir: string;
  private businessesFilePath: string;
  private parentCatFilePath: string;
  private subCatFilePath: string;
  private usersFilePath: string;
  private auditLogsFilePath: string;
  private isInitialized = false;
  private useMemoryFallback = false;

  constructor(customPath?: string) {
    if (customPath) {
      this.baseDir = path.dirname(customPath);
      this.businessesFilePath = customPath;
    } else if (process.env.VERCEL || process.env.NODE_ENV === "production") {
      this.baseDir = path.join(os.tmpdir(), "rmqr");
      this.businessesFilePath = path.join(this.baseDir, "businesses.json");
    } else {
      this.baseDir = path.join(process.cwd(), "data");
      this.businessesFilePath = path.join(this.baseDir, "businesses.json");
    }

    this.parentCatFilePath = path.join(this.baseDir, "parent_categories.json");
    this.subCatFilePath = path.join(this.baseDir, "subcategories.json");
    this.usersFilePath = path.join(this.baseDir, "users.json");
    this.auditLogsFilePath = path.join(this.baseDir, "audit_logs.json");
  }

  async init(): Promise<void> {
    if (this.isInitialized) return;
    try {
      await fs.mkdir(this.baseDir, { recursive: true });

      // Initialize Users
      try {
        await fs.access(this.usersFilePath);
      } catch {
        await this.writeUsersAtomic(SEED_USERS);
      }

      // Initialize Parent Categories
      try {
        await fs.access(this.parentCatFilePath);
      } catch {
        await this.writeParentCategoriesAtomic(INITIAL_PARENT_CATEGORIES);
      }

      // Initialize Subcategories
      try {
        await fs.access(this.subCatFilePath);
      } catch {
        await this.writeSubcategoriesAtomic(INITIAL_SUBCATEGORIES);
      }

      // Initialize Businesses
      try {
        await fs.access(this.businessesFilePath);
      } catch {
        await this.writeBusinessesAtomic(SEED_BUSINESSES);
      }

      this.isInitialized = true;
    } catch (err) {
      console.warn("Filesystem not writable, switching to in-memory fallback:", err);
      this.useMemoryFallback = true;
      this.isInitialized = true;
    }
  }

  // ==========================================
  // USERS / CLIENTS
  // ==========================================
  private async readAllUsers(): Promise<User[]> {
    await this.init();
    let list: User[] = [];
    if (this.useMemoryFallback) {
      list = Array.from(memoryUsers.values());
    } else {
      try {
        const content = await fs.readFile(this.usersFilePath, "utf-8");
        list = JSON.parse(content) as User[];
      } catch {
        list = Array.from(memoryUsers.values());
      }
    }

    if (!list || list.length === 0) {
      list = [...SEED_USERS];
      await this.writeUsersAtomic(list);
      return list;
    }

    // Safe migration: Ensure seed users always have their strong bcrypt password hashes
    let modified = false;
    for (const seed of SEED_USERS) {
      const idx = list.findIndex((u) => u.email.toLowerCase() === seed.email.toLowerCase());
      if (idx >= 0) {
        if (!list[idx].passwordHash && seed.passwordHash) {
          list[idx].passwordHash = seed.passwordHash;
          modified = true;
        }
      } else {
        list.push(seed);
        modified = true;
      }
    }

    if (modified) {
      await this.writeUsersAtomic(list);
    }

    return list;
  }

  private async writeUsersAtomic(users: User[]): Promise<void> {
    users.forEach((u) => memoryUsers.set(u.id, u));
    if (this.useMemoryFallback) return;
    try {
      await fs.writeFile(this.usersFilePath, JSON.stringify(users, null, 2), "utf-8");
    } catch {
      this.useMemoryFallback = true;
    }
  }

  async getUserByEmail(email: string): Promise<User | null> {
    const users = await this.readAllUsers();
    return users.find((u) => u.email.toLowerCase() === email.toLowerCase().trim()) || null;
  }

  async getUserById(id: string): Promise<User | null> {
    const users = await this.readAllUsers();
    return users.find((u) => u.id === id) || null;
  }

  async getAllUsers(): Promise<User[]> {
    return this.readAllUsers();
  }

  async upsertUser(
    data: Omit<User, "id" | "createdAt" | "updatedAt"> & { id?: string }
  ): Promise<User> {
    const users = await this.readAllUsers();
    const now = new Date().toISOString();
    const existingIndex = data.id
      ? users.findIndex((u) => u.id === data.id)
      : users.findIndex((u) => u.email.toLowerCase() === data.email.toLowerCase().trim());

    if (existingIndex >= 0) {
      const existing = users[existingIndex];
      const updated: User = {
        ...existing,
        ...data,
        id: existing.id,
        email: data.email.toLowerCase().trim(),
        updatedAt: now,
      };
      users[existingIndex] = updated;
      await this.writeUsersAtomic(users);
      return updated;
    } else {
      const created: User = {
        ...data,
        id: data.id || `user-${crypto.randomUUID()}`,
        email: data.email.toLowerCase().trim(),
        createdAt: now,
        updatedAt: now,
      };
      users.push(created);
      await this.writeUsersAtomic(users);
      return created;
    }
  }

  async deleteUser(id: string): Promise<boolean> {
    const users = await this.readAllUsers();
    const filtered = users.filter((u) => u.id !== id);
    if (filtered.length === users.length) return false;
    if (this.useMemoryFallback) memoryUsers.delete(id);
    await this.writeUsersAtomic(filtered);
    return true;
  }

  // ==========================================
  // PARENT CATEGORIES
  // ==========================================
  private async readAllParentCategories(): Promise<ParentCategory[]> {
    await this.init();
    let list: ParentCategory[] = [];
    if (this.useMemoryFallback) {
      list = Array.from(memoryParentCategories.values());
    } else {
      try {
        const content = await fs.readFile(this.parentCatFilePath, "utf-8");
        list = JSON.parse(content) as ParentCategory[];
      } catch {
        list = Array.from(memoryParentCategories.values());
      }
    }

    if (!list || list.length === 0) {
      list = [...INITIAL_PARENT_CATEGORIES];
      await this.writeParentCategoriesAtomic(list);
      return list;
    }

    // Safe migration: synchronize initial parent categories while preserving user-created ones
    let modified = false;
    for (const initP of INITIAL_PARENT_CATEGORIES) {
      const idx = list.findIndex((p) => p.id === initP.id || p.slug === initP.slug);
      if (idx >= 0) {
        if (list[idx].name !== initP.name || list[idx].displayOrder !== initP.displayOrder) {
          list[idx] = { ...list[idx], name: initP.name, displayOrder: initP.displayOrder };
          modified = true;
        }
      } else {
        list.push(initP);
        modified = true;
      }
    }

    if (modified) {
      await this.writeParentCategoriesAtomic(list);
    }

    return list;
  }

  private async writeParentCategoriesAtomic(cats: ParentCategory[]): Promise<void> {
    cats.forEach((c) => memoryParentCategories.set(c.id, c));
    if (this.useMemoryFallback) return;
    try {
      await fs.writeFile(this.parentCatFilePath, JSON.stringify(cats, null, 2), "utf-8");
    } catch {
      this.useMemoryFallback = true;
    }
  }

  async getAllParentCategories(): Promise<ParentCategory[]> {
    const list = await this.readAllParentCategories();
    return list.sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
  }

  async getParentCategoryById(id: string): Promise<ParentCategory | null> {
    const list = await this.readAllParentCategories();
    return list.find((c) => c.id === id || c.slug === id) || null;
  }

  async upsertParentCategory(
    data: Omit<ParentCategory, "id" | "createdAt" | "updatedAt"> & { id?: string }
  ): Promise<ParentCategory> {
    const list = await this.readAllParentCategories();
    const now = new Date().toISOString();
    const cleanSlug = data.slug.toLowerCase().trim();

    const existingIndex = data.id
      ? list.findIndex((c) => c.id === data.id)
      : list.findIndex((c) => c.slug.toLowerCase() === cleanSlug);

    if (existingIndex >= 0) {
      const existing = list[existingIndex];
      const updated: ParentCategory = {
        ...existing,
        ...data,
        id: existing.id,
        slug: cleanSlug,
        updatedAt: now,
      };
      list[existingIndex] = updated;
      await this.writeParentCategoriesAtomic(list);
      return updated;
    } else {
      const created: ParentCategory = {
        ...data,
        id: data.id || `pcat-${crypto.randomUUID()}`,
        slug: cleanSlug,
        createdAt: now,
        updatedAt: now,
      };
      list.push(created);
      await this.writeParentCategoriesAtomic(list);
      return created;
    }
  }

  async deleteParentCategory(id: string): Promise<{ success: boolean; error?: string }> {
    const bizCount = await this.countBusinessesByParentCategory(id);
    if (bizCount > 0) {
      return {
        success: false,
        error: `Cannot delete parent category: ${bizCount} active business(es) are assigned to it. Please reassign them first.`,
      };
    }

    // Check if subcategories exist under it
    const subcats = await this.getAllSubcategories(id);
    if (subcats.length > 0) {
      return {
        success: false,
        error: `Cannot delete parent category: it contains ${subcats.length} subcategory/subcategories. Please delete or reassign them first.`,
      };
    }

    const list = await this.readAllParentCategories();
    const filtered = list.filter((c) => c.id !== id);
    if (filtered.length === list.length) return { success: false, error: "Parent category not found." };
    if (this.useMemoryFallback) memoryParentCategories.delete(id);
    await this.writeParentCategoriesAtomic(filtered);
    return { success: true };
  }

  // ==========================================
  // SUBCATEGORIES
  // ==========================================
  private async readAllSubcategories(): Promise<Subcategory[]> {
    await this.init();
    let list: Subcategory[] = [];
    if (this.useMemoryFallback) {
      list = Array.from(memorySubcategories.values());
    } else {
      try {
        const content = await fs.readFile(this.subCatFilePath, "utf-8");
        list = JSON.parse(content) as Subcategory[];
      } catch {
        list = Array.from(memorySubcategories.values());
      }
    }

    if (!list || list.length === 0) {
      list = [...INITIAL_SUBCATEGORIES];
      await this.writeSubcategoriesAtomic(list);
      return list;
    }

    // Safe migration: synchronize initial subcategories and their reviewQuestions while preserving user-created ones
    let modified = false;
    for (const initS of INITIAL_SUBCATEGORIES) {
      const idx = list.findIndex((s) => s.id === initS.id || s.slug === initS.slug);
      if (idx >= 0) {
        if (
          list[idx].reviewQuestion !== initS.reviewQuestion ||
          list[idx].parentId !== initS.parentId ||
          list[idx].name !== initS.name ||
          JSON.stringify(list[idx].services) !== JSON.stringify(initS.services)
        ) {
          list[idx] = {
            ...list[idx],
            reviewQuestion: initS.reviewQuestion,
            parentId: initS.parentId,
            name: initS.name,
            services: initS.services,
          };
          modified = true;
        }
      } else {
        list.push(initS);
        modified = true;
      }
    }

    if (modified) {
      await this.writeSubcategoriesAtomic(list);
    }

    return list;
  }

  private async writeSubcategoriesAtomic(subcats: Subcategory[]): Promise<void> {
    subcats.forEach((s) => memorySubcategories.set(s.id, s));
    if (this.useMemoryFallback) return;
    try {
      await fs.writeFile(this.subCatFilePath, JSON.stringify(subcats, null, 2), "utf-8");
    } catch {
      this.useMemoryFallback = true;
    }
  }

  async getAllSubcategories(parentId?: string): Promise<Subcategory[]> {
    const list = await this.readAllSubcategories();
    const filtered = parentId ? list.filter((s) => s.parentId === parentId) : list;
    return filtered.sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
  }

  async getSubcategoryById(id: string): Promise<Subcategory | null> {
    const list = await this.readAllSubcategories();
    return list.find((s) => s.id === id || s.slug === id) || null;
  }

  async upsertSubcategory(
    data: Omit<Subcategory, "id" | "createdAt" | "updatedAt"> & { id?: string }
  ): Promise<Subcategory> {
    const list = await this.readAllSubcategories();
    const now = new Date().toISOString();
    const cleanSlug = data.slug.toLowerCase().trim();

    const existingIndex = data.id
      ? list.findIndex((s) => s.id === data.id)
      : list.findIndex((s) => s.slug.toLowerCase() === cleanSlug);

    if (existingIndex >= 0) {
      const existing = list[existingIndex];
      const updated: Subcategory = {
        ...existing,
        ...data,
        id: existing.id,
        slug: cleanSlug,
        updatedAt: now,
      };
      list[existingIndex] = updated;
      await this.writeSubcategoriesAtomic(list);
      return updated;
    } else {
      const created: Subcategory = {
        ...data,
        id: data.id || `sub-${crypto.randomUUID()}`,
        slug: cleanSlug,
        createdAt: now,
        updatedAt: now,
      };
      list.push(created);
      await this.writeSubcategoriesAtomic(list);
      return created;
    }
  }

  async deleteSubcategory(id: string): Promise<{ success: boolean; error?: string }> {
    const bizCount = await this.countBusinessesBySubcategory(id);
    if (bizCount > 0) {
      return {
        success: false,
        error: `Cannot delete subcategory: ${bizCount} active business(es) are assigned to it. Please reassign them first.`,
      };
    }

    const list = await this.readAllSubcategories();
    const filtered = list.filter((s) => s.id !== id);
    if (filtered.length === list.length) return { success: false, error: "Subcategory not found." };
    if (this.useMemoryFallback) memorySubcategories.delete(id);
    await this.writeSubcategoriesAtomic(filtered);
    return { success: true };
  }

  // ==========================================
  // BUSINESSES
  // ==========================================
  private async readAllBusinesses(): Promise<Business[]> {
    await this.init();
    let list: Business[] = [];
    if (this.useMemoryFallback) {
      list = Array.from(memoryBusinesses.values());
    } else {
      try {
        const content = await fs.readFile(this.businessesFilePath, "utf-8");
        list = JSON.parse(content) as Business[];
      } catch {
        list = Array.from(memoryBusinesses.values());
      }
    }

    if (!list || list.length === 0) {
      list = [...SEED_BUSINESSES];
      await this.writeBusinessesAtomic(list);
      return list;
    }

    // Safe migration: ensure platform provider (rmsolution) is properly isolated to IT
    let modified = false;
    for (const seed of SEED_BUSINESSES) {
      const idx = list.findIndex((b) => b.id === seed.id || b.slug === seed.slug);
      if (idx >= 0) {
        if (seed.isPlatformProvider && !list[idx].isPlatformProvider) {
          list[idx] = {
            ...list[idx],
            parentCategoryId: seed.parentCategoryId,
            parentCategoryName: seed.parentCategoryName,
            subcategoryId: seed.subcategoryId,
            subcategoryName: seed.subcategoryName,
            categoryId: seed.categoryId,
            categoryName: seed.categoryName,
            isPlatformProvider: true,
            reviewQuestion: seed.reviewQuestion,
            customServices: seed.customServices,
          };
          modified = true;
        }
      } else {
        list.push(seed);
        modified = true;
      }
    }

    if (modified) {
      await this.writeBusinessesAtomic(list);
    }

    return list;
  }

  private async writeBusinessesAtomic(businesses: Business[]): Promise<void> {
    businesses.forEach((b) => memoryBusinesses.set(b.id, b));
    if (this.useMemoryFallback) return;
    try {
      await fs.writeFile(this.businessesFilePath, JSON.stringify(businesses, null, 2), "utf-8");
    } catch {
      this.useMemoryFallback = true;
    }
  }

  async getBusinessBySlug(slug: string): Promise<Business | null> {
    const list = await this.readAllBusinesses();
    const cleanSlug = slug.toLowerCase().trim();
    return (
      list.find(
        (b) =>
          b.slug.toLowerCase() === cleanSlug &&
          b.status !== "deleted" &&
          b.isActive !== false &&
          (b.approvalStatus ?? "approved") === "approved"
      ) || null
    );
  }

  async getPublicBusinesses(): Promise<PublicBusinessSummary[]> {
    const list = await this.readAllBusinesses();
    return list
      .filter(
        (b) =>
          b.status !== "deleted" &&
          b.isActive !== false &&
          (b.approvalStatus ?? "approved") === "approved"
      )
      .map((b) => ({
        id: b.id,
        name: b.name,
        slug: b.slug,
        parentCategoryId: b.parentCategoryId,
        parentCategoryName: b.parentCategoryName,
        subcategoryId: b.subcategoryId,
        subcategoryName: b.subcategoryName,
        categoryName: b.categoryName,
        description: b.description,
        logoUrl: b.logoUrl,
        accentColor: b.accentColor,
        customServices: b.customServices,
        isPlatformProvider: b.isPlatformProvider,
      }));
  }

  async getBusinessesByClient(clientId: string): Promise<Business[]> {
    const list = await this.readAllBusinesses();
    return list.filter((b) => b.clientId === clientId && b.status !== "deleted");
  }

  async getAllBusinesses(includeDeleted = false): Promise<Business[]> {
    const list = await this.readAllBusinesses();
    if (includeDeleted) return list;
    return list.filter((b) => b.status !== "deleted");
  }

  async upsertBusiness(
    data: Omit<Business, "id" | "createdAt" | "updatedAt"> & { id?: string },
    userId = "system",
    userRole: "admin" | "client" = "admin"
  ): Promise<Business> {
    const list = await this.readAllBusinesses();
    const now = new Date().toISOString();
    const cleanSlug = data.slug.toLowerCase().trim();

    const existingIndex = data.id
      ? list.findIndex((b) => b.id === data.id)
      : list.findIndex((b) => b.slug.toLowerCase() === cleanSlug);

    let result: Business;
    let action: "create" | "update" = "create";

    if (existingIndex >= 0) {
      action = "update";
      const existing = list[existingIndex];

      // Ownership enforcement
      if (userRole === "client" && existing.clientId !== userId) {
        throw new Error("Unauthorized: You do not have permission to modify this business.");
      }

      const updated: Business = {
        ...existing,
        ...data,
        id: existing.id,
        slug: cleanSlug,
        status: data.status || existing.status || "active",
        approvalStatus: data.approvalStatus || existing.approvalStatus || "approved",
        isActive: data.isActive !== undefined ? data.isActive : (existing.isActive ?? true),
        updatedAt: now,
      };
      list[existingIndex] = updated;
      result = updated;
    } else {
      action = "create";
      const created: Business = {
        ...data,
        id: data.id || crypto.randomUUID(),
        clientId: data.clientId || userId,
        slug: cleanSlug,
        status: data.status || "active",
        approvalStatus: data.approvalStatus || "approved",
        isActive: data.isActive !== undefined ? data.isActive : true,
        createdAt: now,
        updatedAt: now,
      };
      list.push(created);
      result = created;
    }

    await this.writeBusinessesAtomic(list);

    // Record audit log
    await this.addAuditLog({
      businessId: result.id,
      businessName: result.name,
      userId,
      userRole,
      action,
      details: {
        name: result.name,
        slug: result.slug,
        parentCategoryId: result.parentCategoryId,
        subcategoryId: result.subcategoryId,
      },
    });

    return result;
  }

  async approveBusiness(id: string, adminUserId: string): Promise<Business | null> {
    const list = await this.readAllBusinesses();
    const index = list.findIndex((b) => b.id === id && b.status !== "deleted");
    if (index === -1) return null;

    const now = new Date().toISOString();
    const updated: Business = {
      ...list[index],
      approvalStatus: "approved",
      approvedBy: adminUserId,
      approvedAt: now,
      rejectionReason: undefined,
      isActive: true,
      status: "active",
      updatedAt: now,
    };
    list[index] = updated;
    await this.writeBusinessesAtomic(list);

    await this.addAuditLog({
      businessId: updated.id,
      businessName: updated.name,
      userId: adminUserId,
      userRole: "admin",
      action: "approve",
      details: { slug: updated.slug },
    });

    return updated;
  }

  async rejectBusiness(
    id: string,
    adminUserId: string,
    reason?: string
  ): Promise<Business | null> {
    const list = await this.readAllBusinesses();
    const index = list.findIndex((b) => b.id === id && b.status !== "deleted");
    if (index === -1) return null;

    const now = new Date().toISOString();
    const updated: Business = {
      ...list[index],
      approvalStatus: "rejected",
      approvedBy: adminUserId,
      approvedAt: now,
      rejectionReason: reason?.trim() || "Rejected by Administrator",
      isActive: false,
      updatedAt: now,
    };
    list[index] = updated;
    await this.writeBusinessesAtomic(list);

    await this.addAuditLog({
      businessId: updated.id,
      businessName: updated.name,
      userId: adminUserId,
      userRole: "admin",
      action: "reject",
      details: { slug: updated.slug, reason: updated.rejectionReason },
    });

    return updated;
  }

  async softDeleteBusiness(
    id: string,
    userId = "system",
    userRole: "admin" | "client" = "admin"
  ): Promise<boolean> {
    const list = await this.readAllBusinesses();
    const index = list.findIndex((b) => b.id === id);
    if (index === -1) return false;

    const existing = list[index];
    if (userRole === "client" && existing.clientId !== userId) {
      throw new Error("Unauthorized: You do not have permission to delete this business.");
    }

    existing.status = "deleted";
    existing.isActive = false;
    existing.updatedAt = new Date().toISOString();

    await this.writeBusinessesAtomic(list);

    await this.addAuditLog({
      businessId: existing.id,
      businessName: existing.name,
      userId,
      userRole,
      action: "delete",
      details: { name: existing.name, slug: existing.slug },
    });

    return true;
  }

  async deleteBusiness(
    id: string,
    userId = "system",
    userRole: "admin" | "client" = "admin"
  ): Promise<boolean> {
    return this.softDeleteBusiness(id, userId, userRole);
  }

  async countBusinessesByParentCategory(parentCategoryId: string): Promise<number> {
    const list = await this.readAllBusinesses();
    return list.filter(
      (b) =>
        b.parentCategoryId === parentCategoryId &&
        b.status !== "deleted" &&
        b.isActive !== false
    ).length;
  }

  async countBusinessesBySubcategory(subcategoryId: string): Promise<number> {
    const list = await this.readAllBusinesses();
    return list.filter(
      (b) =>
        (b.subcategoryId === subcategoryId || b.categoryId === subcategoryId) &&
        b.status !== "deleted" &&
        b.isActive !== false
    ).length;
  }

  // ==========================================
  // AUDIT LOGS
  // ==========================================
  async getAuditLogs(businessId?: string): Promise<BusinessAuditLog[]> {
    await this.init();
    let logs: BusinessAuditLog[] = [];
    if (this.useMemoryFallback) {
      logs = memoryAuditLogs;
    } else {
      try {
        const content = await fs.readFile(this.auditLogsFilePath, "utf-8");
        logs = JSON.parse(content) as BusinessAuditLog[];
      } catch {
        logs = memoryAuditLogs;
      }
    }
    const filtered = businessId ? logs.filter((l) => l.businessId === businessId) : logs;
    return filtered.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }

  async addAuditLog(
    log: Omit<BusinessAuditLog, "id" | "timestamp">
  ): Promise<BusinessAuditLog> {
    const fullLog: BusinessAuditLog = {
      ...log,
      id: `audit-${crypto.randomUUID()}`,
      timestamp: new Date().toISOString(),
    };

    memoryAuditLogs.push(fullLog);
    if (!this.useMemoryFallback) {
      try {
        let logs: BusinessAuditLog[] = [];
        try {
          const content = await fs.readFile(this.auditLogsFilePath, "utf-8");
          logs = JSON.parse(content);
        } catch {
          logs = [];
        }
        logs.push(fullLog);
        await fs.writeFile(this.auditLogsFilePath, JSON.stringify(logs, null, 2), "utf-8");
      } catch {
        this.useMemoryFallback = true;
      }
    }

    return fullLog;
  }

  // ==========================================
  // LEGACY BACKWARDS COMPATIBILITY
  // ==========================================
  async getAllCategories(): Promise<BusinessCategory[]> {
    const subcats = await this.readAllSubcategories();
    return subcats.map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      description: s.description,
      reviewQuestion: s.reviewQuestion,
      isActive: s.isActive,
      services: s.services,
      placeholderText: s.placeholderText,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    }));
  }

  async getCategoryById(id: string): Promise<BusinessCategory | null> {
    const sub = await this.getSubcategoryById(id);
    if (sub) {
      return {
        id: sub.id,
        name: sub.name,
        slug: sub.slug,
        description: sub.description,
        reviewQuestion: sub.reviewQuestion,
        isActive: sub.isActive,
        services: sub.services,
        placeholderText: sub.placeholderText,
        createdAt: sub.createdAt,
        updatedAt: sub.updatedAt,
      };
    }
    // Also check parent categories
    const parent = await this.getParentCategoryById(id);
    if (parent) {
      return {
        id: parent.id,
        name: parent.name,
        slug: parent.slug,
        description: parent.description,
        isActive: parent.isActive,
        services: [],
        createdAt: parent.createdAt,
        updatedAt: parent.updatedAt,
      };
    }
    return null;
  }

  async upsertCategory(
    data: Omit<BusinessCategory, "id" | "createdAt" | "updatedAt"> & { id?: string }
  ): Promise<BusinessCategory> {
    const sub = await this.upsertSubcategory({
      id: data.id,
      parentId: "pcat-other",
      name: data.name,
      slug: data.slug,
      description: data.description,
      services: data.services,
      placeholderText: data.placeholderText,
      isActive: data.isActive,
    });
    return {
      id: sub.id,
      name: sub.name,
      slug: sub.slug,
      description: sub.description,
      isActive: sub.isActive,
      services: sub.services,
      placeholderText: sub.placeholderText,
      createdAt: sub.createdAt,
      updatedAt: sub.updatedAt,
    };
  }

  async deleteCategory(id: string): Promise<boolean> {
    const res = await this.deleteSubcategory(id);
    return res.success;
  }
}
