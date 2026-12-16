import { Pool } from "pg";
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
import { SEED_BUSINESSES, SEED_USERS } from "./json-adapter";
import {
  INITIAL_PARENT_CATEGORIES,
  INITIAL_SUBCATEGORIES,
} from "@/lib/categories";

export function sanitizePostgresConnectionString(connectionString: string): {
  cleanUrl: string;
  useSsl: boolean;
} {
  try {
    const parsed = new URL(connectionString);
    const hadSslParam = parsed.searchParams.has("sslmode");
    const isLocal =
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "::1";
    parsed.searchParams.delete("sslmode");
    parsed.searchParams.delete("uselibpqcompat");
    return {
      cleanUrl: parsed.toString(),
      useSsl: !isLocal || hadSslParam || process.env.NODE_ENV === "production",
    };
  } catch {
    return {
      cleanUrl: connectionString,
      useSsl: process.env.NODE_ENV === "production" || connectionString.includes("sslmode="),
    };
  }
}

export class PostgresStorageAdapter implements StorageAdapter {
  private pool: Pool;
  private isInitialized = false;
  private initPromise: Promise<void> | null = null;

  constructor(connectionString: string) {
    const { cleanUrl, useSsl } = sanitizePostgresConnectionString(connectionString);
    this.pool = new Pool({
      connectionString: cleanUrl,
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
      max: 5,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    });
  }

  async init(): Promise<void> {
    if (this.isInitialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = this.runInit().catch((err) => {
      this.initPromise = null;
      throw err;
    });

    return this.initPromise;
  }

  private async runInit(): Promise<void> {

    const query = `
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(64) PRIMARY KEY,
        email VARCHAR(160) UNIQUE NOT NULL,
        password_hash TEXT,
        name VARCHAR(120) NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'client',
        company_name VARCHAR(160),
        phone VARCHAR(30),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS parent_categories (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        slug VARCHAR(100) UNIQUE NOT NULL,
        icon VARCHAR(50),
        description TEXT,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        display_order INT DEFAULT 1,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS subcategories (
        id VARCHAR(64) PRIMARY KEY,
        parent_id VARCHAR(64) NOT NULL,
        name VARCHAR(120) NOT NULL,
        slug VARCHAR(100) UNIQUE NOT NULL,
        description TEXT,
        review_question TEXT,
        services JSONB NOT NULL DEFAULT '[]'::jsonb,
        placeholder_text JSONB,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        display_order INT DEFAULT 1,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS business_categories (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        slug VARCHAR(100) UNIQUE NOT NULL,
        description TEXT,
        review_question TEXT,
        icon VARCHAR(50),
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        services JSONB NOT NULL DEFAULT '[]'::jsonb,
        placeholder_text JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS businesses (
        id VARCHAR(64) PRIMARY KEY,
        client_id VARCHAR(64),
        client_name VARCHAR(120),
        name VARCHAR(120) NOT NULL,
        slug VARCHAR(100) UNIQUE NOT NULL,
        parent_category_id VARCHAR(64),
        parent_category_name VARCHAR(120),
        subcategory_id VARCHAR(64),
        subcategory_name VARCHAR(120),
        category_id VARCHAR(64),
        category_name VARCHAR(120),
        review_question TEXT,
        is_platform_provider BOOLEAN DEFAULT FALSE,
        google_review_url TEXT NOT NULL,
        logo_url TEXT,
        description TEXT,
        accent_color VARCHAR(16),
        custom_services JSONB NOT NULL DEFAULT '[]'::jsonb,
        status VARCHAR(20) NOT NULL DEFAULT 'active',
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        approval_status VARCHAR(20) NOT NULL DEFAULT 'approved',
        approved_by VARCHAR(64),
        approved_at TIMESTAMPTZ,
        rejection_reason TEXT,
        contact_email VARCHAR(160),
        contact_phone VARCHAR(30),
        address TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS business_audit_logs (
        id VARCHAR(64) PRIMARY KEY,
        business_id VARCHAR(64) NOT NULL,
        business_name VARCHAR(120),
        user_id VARCHAR(64) NOT NULL,
        user_email VARCHAR(160),
        user_role VARCHAR(20) NOT NULL,
        action VARCHAR(40) NOT NULL,
        details JSONB,
        timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_businesses_slug ON businesses(slug);
      CREATE INDEX IF NOT EXISTS idx_businesses_client ON businesses(client_id);
      CREATE INDEX IF NOT EXISTS idx_subcategories_parent ON subcategories(parent_id);

      -- Migration additions for existing tables
      ALTER TABLE businesses ADD COLUMN IF NOT EXISTS review_question TEXT;
      ALTER TABLE businesses ADD COLUMN IF NOT EXISTS is_platform_provider BOOLEAN DEFAULT FALSE;
      ALTER TABLE businesses ADD COLUMN IF NOT EXISTS approval_status VARCHAR(20) NOT NULL DEFAULT 'approved';
      ALTER TABLE businesses ADD COLUMN IF NOT EXISTS approved_by VARCHAR(64);
      ALTER TABLE businesses ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;
      ALTER TABLE businesses ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
      ALTER TABLE subcategories ADD COLUMN IF NOT EXISTS review_question TEXT;
      ALTER TABLE business_categories ADD COLUMN IF NOT EXISTS review_question TEXT;

      -- Update legacy seed users with strong hashes if password_hash was null
      UPDATE users SET password_hash = '$2b$12$exQec3nmzaEGwBSQtlQTVe12kOJl4SDrjJrLPOCG3fxdma/SCCwQW' WHERE email = 'kartik@restaurant.com' AND password_hash IS NULL;
      UPDATE users SET password_hash = '$2b$12$WP8CoFmlVTsLo5BGWshQTuPSsNNzF6C89gQO1FyIfAqdB9VjZ4lZm' WHERE email = 'client@rmsolution.com' AND password_hash IS NULL;
      UPDATE users SET password_hash = '$2b$12$ZkuBmwREUPv3HmBiKzCJkOb6Ng/WZccI/nF6y3PKzt2ugUy3LQyUa' WHERE email = 'admin@rmsolution.com' AND password_hash IS NULL;
    `;

    await this.pool.query(query);

    // Seed users if empty (using *Raw helpers to avoid recursive init() calls)
    const uCount = await this.pool.query("SELECT COUNT(*) FROM users");
    if (parseInt(uCount.rows[0].count, 10) === 0) {
      for (const u of SEED_USERS) {
        await this.upsertUserRaw(u);
      }
    }

    // Seed parent categories if empty
    const pCount = await this.pool.query("SELECT COUNT(*) FROM parent_categories");
    if (parseInt(pCount.rows[0].count, 10) === 0) {
      for (const p of INITIAL_PARENT_CATEGORIES) {
        await this.upsertParentCategoryRaw(p);
      }
    }

    // Seed subcategories if empty
    const sCount = await this.pool.query("SELECT COUNT(*) FROM subcategories");
    if (parseInt(sCount.rows[0].count, 10) === 0) {
      for (const s of INITIAL_SUBCATEGORIES) {
        await this.upsertSubcategoryRaw(s);
      }
    }

    // Seed businesses if empty
    const bCount = await this.pool.query("SELECT COUNT(*) FROM businesses");
    if (parseInt(bCount.rows[0].count, 10) === 0) {
      for (const b of SEED_BUSINESSES) {
        await this.upsertBusinessRaw(b, "system", "admin", false);
      }
    }

    this.isInitialized = true;
  }

  // ==========================================
  // USERS
  // ==========================================
  async getUserByEmail(email: string): Promise<User | null> {
    await this.init();
    const res = await this.pool.query(
      `SELECT id, email, password_hash as "passwordHash", name, role,
              company_name as "companyName", phone,
              created_at as "createdAt", updated_at as "updatedAt"
       FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email.trim()]
    );
    if (res.rows.length === 0) return null;
    return res.rows[0];
  }

  async getUserById(id: string): Promise<User | null> {
    await this.init();
    const res = await this.pool.query(
      `SELECT id, email, password_hash as "passwordHash", name, role,
              company_name as "companyName", phone,
              created_at as "createdAt", updated_at as "updatedAt"
       FROM users WHERE id = $1 LIMIT 1`,
      [id]
    );
    if (res.rows.length === 0) return null;
    return res.rows[0];
  }

  async getAllUsers(): Promise<User[]> {
    await this.init();
    const res = await this.pool.query(
      `SELECT id, email, password_hash as "passwordHash", name, role,
              company_name as "companyName", phone,
              created_at as "createdAt", updated_at as "updatedAt"
       FROM users ORDER BY created_at DESC`
    );
    return res.rows;
  }

  async upsertUser(
    user: Omit<User, "id" | "createdAt" | "updatedAt"> & { id?: string }
  ): Promise<User> {
    await this.init();
    return this.upsertUserRaw(user);
  }

  private async upsertUserRaw(
    user: Omit<User, "id" | "createdAt" | "updatedAt"> & { id?: string }
  ): Promise<User> {
    const id = user.id || `user-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const query = `
      INSERT INTO users (id, email, password_hash, name, role, company_name, phone, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)
      ON CONFLICT (email) DO UPDATE SET
        name = EXCLUDED.name,
        password_hash = COALESCE(EXCLUDED.password_hash, users.password_hash),
        role = EXCLUDED.role,
        company_name = EXCLUDED.company_name,
        phone = EXCLUDED.phone,
        updated_at = EXCLUDED.updated_at
      RETURNING id, email, password_hash as "passwordHash", name, role,
                company_name as "companyName", phone,
                created_at as "createdAt", updated_at as "updatedAt";
    `;
    const res = await this.pool.query(query, [
      id,
      user.email.toLowerCase().trim(),
      user.passwordHash || null,
      user.name.trim(),
      user.role || "client",
      user.companyName || null,
      user.phone || null,
      now,
    ]);
    return res.rows[0];
  }

  async deleteUser(id: string): Promise<boolean> {
    await this.init();
    const res = await this.pool.query("DELETE FROM users WHERE id = $1", [id]);
    return (res.rowCount ?? 0) > 0;
  }

  // ==========================================
  // PARENT CATEGORIES
  // ==========================================
  async getAllParentCategories(): Promise<ParentCategory[]> {
    await this.init();
    const res = await this.pool.query(
      `SELECT id, name, slug, icon, description, is_active as "isActive",
              display_order as "displayOrder",
              created_at as "createdAt", updated_at as "updatedAt"
       FROM parent_categories ORDER BY display_order ASC, name ASC`
    );
    return res.rows.map((r) => ({ ...r, isActive: Boolean(r.isActive) }));
  }

  async getParentCategoryById(id: string): Promise<ParentCategory | null> {
    await this.init();
    const res = await this.pool.query(
      `SELECT id, name, slug, icon, description, is_active as "isActive",
              display_order as "displayOrder",
              created_at as "createdAt", updated_at as "updatedAt"
       FROM parent_categories WHERE id = $1 OR LOWER(slug) = LOWER($1) LIMIT 1`,
      [id]
    );
    if (res.rows.length === 0) return null;
    return { ...res.rows[0], isActive: Boolean(res.rows[0].isActive) };
  }

  async upsertParentCategory(
    data: Omit<ParentCategory, "id" | "createdAt" | "updatedAt"> & { id?: string }
  ): Promise<ParentCategory> {
    await this.init();
    return this.upsertParentCategoryRaw(data);
  }

  private async upsertParentCategoryRaw(
    data: Omit<ParentCategory, "id" | "createdAt" | "updatedAt"> & { id?: string }
  ): Promise<ParentCategory> {
    const id = data.id || `pcat-${crypto.randomUUID()}`;
    const cleanSlug = data.slug.toLowerCase().trim();
    const now = new Date().toISOString();

    if (data.id) {
      const updateRes = await this.pool.query(
        `UPDATE parent_categories
         SET name = $2, slug = $3, icon = $4, description = $5, is_active = $6, display_order = $7, updated_at = $8
         WHERE id = $1
         RETURNING id, name, slug, icon, description, is_active as "isActive",
                   display_order as "displayOrder",
                   created_at as "createdAt", updated_at as "updatedAt";`,
        [
          id,
          data.name.trim(),
          cleanSlug,
          data.icon || null,
          data.description || null,
          data.isActive ?? true,
          data.displayOrder || 1,
          now,
        ]
      );
      if (updateRes.rows.length > 0) {
        return { ...updateRes.rows[0], isActive: Boolean(updateRes.rows[0].isActive) };
      }
    }

    const query = `
      INSERT INTO parent_categories (id, name, slug, icon, description, is_active, display_order, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)
      ON CONFLICT (slug) DO UPDATE SET
        name = EXCLUDED.name,
        icon = EXCLUDED.icon,
        description = EXCLUDED.description,
        is_active = EXCLUDED.is_active,
        display_order = EXCLUDED.display_order,
        updated_at = EXCLUDED.updated_at
      RETURNING id, name, slug, icon, description, is_active as "isActive",
                display_order as "displayOrder",
                created_at as "createdAt", updated_at as "updatedAt";
    `;
    const res = await this.pool.query(query, [
      id,
      data.name.trim(),
      cleanSlug,
      data.icon || null,
      data.description || null,
      data.isActive ?? true,
      data.displayOrder || 1,
      now,
    ]);
    return { ...res.rows[0], isActive: Boolean(res.rows[0].isActive) };
  }

  async deleteParentCategory(id: string): Promise<{ success: boolean; error?: string }> {
    await this.init();
    const bizCount = await this.countBusinessesByParentCategory(id);
    if (bizCount > 0) {
      return {
        success: false,
        error: `Cannot delete parent category: ${bizCount} active business(es) are assigned to it.`,
      };
    }
    const subcats = await this.getAllSubcategories(id);
    if (subcats.length > 0) {
      return {
        success: false,
        error: `Cannot delete parent category: it contains ${subcats.length} subcategories.`,
      };
    }
    const res = await this.pool.query("DELETE FROM parent_categories WHERE id = $1", [id]);
    return { success: (res.rowCount ?? 0) > 0 };
  }

  // ==========================================
  // SUBCATEGORIES
  // ==========================================
  async getAllSubcategories(parentId?: string): Promise<Subcategory[]> {
    await this.init();
    let query = `
      SELECT id, parent_id as "parentId", name, slug, description, review_question as "reviewQuestion",
             services, placeholder_text as "placeholderText", is_active as "isActive",
             display_order as "displayOrder",
             created_at as "createdAt", updated_at as "updatedAt"
      FROM subcategories
    `;
    const params: unknown[] = [];
    if (parentId) {
      query += ` WHERE parent_id = $1`;
      params.push(parentId);
    }
    query += ` ORDER BY display_order ASC, name ASC`;

    const res = await this.pool.query(query, params);
    return res.rows.map((r) => ({
      ...r,
      services: Array.isArray(r.services) ? r.services : JSON.parse(r.services || "[]"),
      isActive: Boolean(r.isActive),
    }));
  }

  async getSubcategoryById(id: string): Promise<Subcategory | null> {
    await this.init();
    const res = await this.pool.query(
      `SELECT id, parent_id as "parentId", name, slug, description, review_question as "reviewQuestion",
              services, placeholder_text as "placeholderText", is_active as "isActive",
              display_order as "displayOrder",
              created_at as "createdAt", updated_at as "updatedAt"
       FROM subcategories WHERE id = $1 OR LOWER(slug) = LOWER($1) LIMIT 1`,
      [id]
    );
    if (res.rows.length === 0) return null;
    const r = res.rows[0];
    return {
      ...r,
      services: Array.isArray(r.services) ? r.services : JSON.parse(r.services || "[]"),
      isActive: Boolean(r.isActive),
    };
  }

  async upsertSubcategory(
    data: Omit<Subcategory, "id" | "createdAt" | "updatedAt"> & { id?: string }
  ): Promise<Subcategory> {
    await this.init();
    return this.upsertSubcategoryRaw(data);
  }

  private async upsertSubcategoryRaw(
    data: Omit<Subcategory, "id" | "createdAt" | "updatedAt"> & { id?: string }
  ): Promise<Subcategory> {
    const id = data.id || `sub-${crypto.randomUUID()}`;
    const cleanSlug = data.slug.toLowerCase().trim();
    const now = new Date().toISOString();

    if (data.id) {
      const updateRes = await this.pool.query(
        `UPDATE subcategories
         SET parent_id = $2, name = $3, slug = $4, description = $5, review_question = $6,
             services = $7, placeholder_text = $8, is_active = $9, display_order = $10, updated_at = $11
         WHERE id = $1
         RETURNING id, parent_id as "parentId", name, slug, description, review_question as "reviewQuestion",
                   services, placeholder_text as "placeholderText", is_active as "isActive",
                   display_order as "displayOrder",
                   created_at as "createdAt", updated_at as "updatedAt";`,
        [
          id,
          data.parentId,
          data.name.trim(),
          cleanSlug,
          data.description || null,
          data.reviewQuestion || null,
          JSON.stringify(data.services || []),
          JSON.stringify(data.placeholderText || null),
          data.isActive ?? true,
          data.displayOrder || 1,
          now,
        ]
      );
      if (updateRes.rows.length > 0) {
        const r = updateRes.rows[0];
        return {
          ...r,
          services: Array.isArray(r.services) ? r.services : JSON.parse(r.services || "[]"),
          isActive: Boolean(r.isActive),
        };
      }
    }

    const query = `
      INSERT INTO subcategories (id, parent_id, name, slug, description, review_question, services, placeholder_text, is_active, display_order, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11)
      ON CONFLICT (slug) DO UPDATE SET
        parent_id = EXCLUDED.parent_id,
        name = EXCLUDED.name,
        description = EXCLUDED.description,
        review_question = EXCLUDED.review_question,
        services = EXCLUDED.services,
        placeholder_text = EXCLUDED.placeholder_text,
        is_active = EXCLUDED.is_active,
        display_order = EXCLUDED.display_order,
        updated_at = EXCLUDED.updated_at
      RETURNING id, parent_id as "parentId", name, slug, description, review_question as "reviewQuestion",
                services, placeholder_text as "placeholderText", is_active as "isActive",
                display_order as "displayOrder",
                created_at as "createdAt", updated_at as "updatedAt";
    `;
    const res = await this.pool.query(query, [
      id,
      data.parentId,
      data.name.trim(),
      cleanSlug,
      data.description || null,
      data.reviewQuestion || null,
      JSON.stringify(data.services || []),
      JSON.stringify(data.placeholderText || null),
      data.isActive ?? true,
      data.displayOrder || 1,
      now,
    ]);
    const r = res.rows[0];
    return {
      ...r,
      services: Array.isArray(r.services) ? r.services : JSON.parse(r.services || "[]"),
      isActive: Boolean(r.isActive),
    };
  }

  async deleteSubcategory(id: string): Promise<{ success: boolean; error?: string }> {
    await this.init();
    const bizCount = await this.countBusinessesBySubcategory(id);
    if (bizCount > 0) {
      return {
        success: false,
        error: `Cannot delete subcategory: ${bizCount} active business(es) are assigned to it.`,
      };
    }
    const res = await this.pool.query("DELETE FROM subcategories WHERE id = $1", [id]);
    return { success: (res.rowCount ?? 0) > 0 };
  }

  // ==========================================
  // BUSINESSES
  // ==========================================
  async getBusinessBySlug(slug: string): Promise<Business | null> {
    await this.init();
    const res = await this.pool.query(
      `SELECT id, client_id as "clientId", client_name as "clientName",
              name, slug, parent_category_id as "parentCategoryId",
              parent_category_name as "parentCategoryName",
              subcategory_id as "subcategoryId", subcategory_name as "subcategoryName",
              category_id as "categoryId", category_name as "categoryName",
              review_question as "reviewQuestion", is_platform_provider as "isPlatformProvider",
              google_review_url as "googleReviewUrl", logo_url as "logoUrl",
              description, accent_color as "accentColor", custom_services as "customServices",
              status, is_active as "isActive",
              approval_status as "approvalStatus", approved_by as "approvedBy",
              approved_at as "approvedAt", rejection_reason as "rejectionReason",
              contact_email as "contactEmail",
              contact_phone as "contactPhone", address,
              created_at as "createdAt", updated_at as "updatedAt"
       FROM businesses 
       WHERE LOWER(slug) = LOWER($1) AND status != 'deleted' AND is_active = TRUE
         AND (approval_status IS NULL OR approval_status = 'approved')
       LIMIT 1`,
      [slug.trim()]
    );
    if (res.rows.length === 0) return null;
    return this.mapBusinessRow(res.rows[0]);
  }

  async getPublicBusinesses(): Promise<PublicBusinessSummary[]> {
    await this.init();
    const res = await this.pool.query(
      `SELECT id, name, slug, parent_category_id as "parentCategoryId",
              parent_category_name as "parentCategoryName",
              subcategory_id as "subcategoryId", subcategory_name as "subcategoryName",
              category_name as "categoryName", description, logo_url as "logoUrl",
              accent_color as "accentColor", custom_services as "customServices",
              is_platform_provider as "isPlatformProvider"
       FROM businesses
       WHERE status != 'deleted' AND is_active = TRUE
         AND (approval_status IS NULL OR approval_status = 'approved')
       ORDER BY updated_at DESC`
    );
    return res.rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      slug: String(r.slug),
      parentCategoryId: r.parentCategoryId ? String(r.parentCategoryId) : undefined,
      parentCategoryName: r.parentCategoryName ? String(r.parentCategoryName) : undefined,
      subcategoryId: r.subcategoryId ? String(r.subcategoryId) : undefined,
      subcategoryName: r.subcategoryName ? String(r.subcategoryName) : undefined,
      categoryName: r.categoryName ? String(r.categoryName) : undefined,
      description: r.description ? String(r.description) : undefined,
      logoUrl: r.logoUrl ? String(r.logoUrl) : undefined,
      accentColor: r.accentColor ? String(r.accentColor) : undefined,
      customServices: Array.isArray(r.customServices)
        ? (r.customServices as string[])
        : JSON.parse(String(r.customServices || "[]")),
      isPlatformProvider: Boolean(r.isPlatformProvider ?? false),
    }));
  }

  async getBusinessesByClient(clientId: string): Promise<Business[]> {
    await this.init();
    const res = await this.pool.query(
      `SELECT id, client_id as "clientId", client_name as "clientName",
              name, slug, parent_category_id as "parentCategoryId",
              parent_category_name as "parentCategoryName",
              subcategory_id as "subcategoryId", subcategory_name as "subcategoryName",
              category_id as "categoryId", category_name as "categoryName",
              review_question as "reviewQuestion", is_platform_provider as "isPlatformProvider",
              google_review_url as "googleReviewUrl", logo_url as "logoUrl",
              description, accent_color as "accentColor", custom_services as "customServices",
              status, is_active as "isActive",
              approval_status as "approvalStatus", approved_by as "approvedBy",
              approved_at as "approvedAt", rejection_reason as "rejectionReason",
              contact_email as "contactEmail",
              contact_phone as "contactPhone", address,
              created_at as "createdAt", updated_at as "updatedAt"
       FROM businesses 
       WHERE client_id = $1 AND status != 'deleted'
       ORDER BY updated_at DESC`,
      [clientId]
    );
    return res.rows.map(this.mapBusinessRow);
  }

  async getAllBusinesses(includeDeleted = false): Promise<Business[]> {
    await this.init();
    const filter = includeDeleted ? "" : "WHERE status != 'deleted'";
    const res = await this.pool.query(
      `SELECT id, client_id as "clientId", client_name as "clientName",
              name, slug, parent_category_id as "parentCategoryId",
              parent_category_name as "parentCategoryName",
              subcategory_id as "subcategoryId", subcategory_name as "subcategoryName",
              category_id as "categoryId", category_name as "categoryName",
              review_question as "reviewQuestion", is_platform_provider as "isPlatformProvider",
              google_review_url as "googleReviewUrl", logo_url as "logoUrl",
              description, accent_color as "accentColor", custom_services as "customServices",
              status, is_active as "isActive",
              approval_status as "approvalStatus", approved_by as "approvedBy",
              approved_at as "approvedAt", rejection_reason as "rejectionReason",
              contact_email as "contactEmail",
              contact_phone as "contactPhone", address,
              created_at as "createdAt", updated_at as "updatedAt"
       FROM businesses 
       ${filter}
       ORDER BY updated_at DESC`
    );
    return res.rows.map(this.mapBusinessRow);
  }

  async upsertBusiness(
    data: Omit<Business, "id" | "createdAt" | "updatedAt"> & { id?: string },
    userId = "system",
    userRole: "admin" | "client" = "admin"
  ): Promise<Business> {
    await this.init();
    return this.upsertBusinessRaw(data, userId, userRole, true);
  }

  private async upsertBusinessRaw(
    data: Omit<Business, "id" | "createdAt" | "updatedAt"> & { id?: string },
    userId = "system",
    userRole: "admin" | "client" = "admin",
    recordAudit = true
  ): Promise<Business> {
    const id = data.id || crypto.randomUUID();
    const now = new Date().toISOString();
    const slug = data.slug.toLowerCase().trim();

    // Check ownership if client
    if (userRole === "client" && data.id) {
      const existing = await this.pool.query("SELECT client_id FROM businesses WHERE id = $1", [data.id]);
      if (existing.rows.length > 0 && existing.rows[0].client_id !== userId) {
        throw new Error("Unauthorized: You do not have permission to modify this business.");
      }
    }

    const values = [
      id,
      data.clientId || userId,
      data.clientName || null,
      data.name.trim(),
      slug,
      data.parentCategoryId || null,
      data.parentCategoryName || null,
      data.subcategoryId || null,
      data.subcategoryName || null,
      data.categoryId || data.subcategoryId || null,
      data.categoryName || data.subcategoryName || null,
      data.reviewQuestion || null,
      Boolean(data.isPlatformProvider ?? false),
      data.googleReviewUrl.trim(),
      data.logoUrl?.trim() || null,
      data.description?.trim() || null,
      data.accentColor?.trim() || "#16a34a",
      JSON.stringify(data.customServices || []),
      data.status || "active",
      data.isActive ?? true,
      data.approvalStatus || "approved",
      data.approvedBy || null,
      data.approvedAt || null,
      data.rejectionReason || null,
      data.contactEmail || null,
      data.contactPhone || null,
      data.address || null,
      now,
    ];

    let savedRow: Record<string, unknown> | undefined;

    if (data.id) {
      const updateQuery = `
        UPDATE businesses SET
          client_id = COALESCE(businesses.client_id, $2),
          client_name = COALESCE(businesses.client_name, $3),
          name = $4,
          slug = $5,
          parent_category_id = $6,
          parent_category_name = $7,
          subcategory_id = $8,
          subcategory_name = $9,
          category_id = $10,
          category_name = $11,
          review_question = $12,
          is_platform_provider = $13,
          google_review_url = $14,
          logo_url = $15,
          description = $16,
          accent_color = $17,
          custom_services = $18,
          status = $19,
          is_active = $20,
          approval_status = $21,
          approved_by = COALESCE($22, businesses.approved_by),
          approved_at = COALESCE($23, businesses.approved_at),
          rejection_reason = $24,
          contact_email = $25,
          contact_phone = $26,
          address = $27,
          updated_at = $28
        WHERE id = $1
        RETURNING id, client_id as "clientId", client_name as "clientName",
                  name, slug, parent_category_id as "parentCategoryId",
                  parent_category_name as "parentCategoryName",
                  subcategory_id as "subcategoryId", subcategory_name as "subcategoryName",
                  category_id as "categoryId", category_name as "categoryName",
                  review_question as "reviewQuestion", is_platform_provider as "isPlatformProvider",
                  google_review_url as "googleReviewUrl", logo_url as "logoUrl",
                  description, accent_color as "accentColor", custom_services as "customServices",
                  status, is_active as "isActive",
                  approval_status as "approvalStatus", approved_by as "approvedBy",
                  approved_at as "approvedAt", rejection_reason as "rejectionReason",
                  contact_email as "contactEmail",
                  contact_phone as "contactPhone", address,
                  created_at as "createdAt", updated_at as "updatedAt";
      `;
      const updateRes = await this.pool.query(updateQuery, values);
      if (updateRes.rows.length > 0) {
        savedRow = updateRes.rows[0];
      }
    }

    if (!savedRow) {
      const insertQuery = `
        INSERT INTO businesses (
          id, client_id, client_name, name, slug,
          parent_category_id, parent_category_name, subcategory_id, subcategory_name,
          category_id, category_name, review_question, is_platform_provider,
          google_review_url, logo_url,
          description, accent_color, custom_services, status, is_active,
          approval_status, approved_by, approved_at, rejection_reason,
          contact_email, contact_phone, address, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $28)
        ON CONFLICT (slug) DO UPDATE SET
          name = EXCLUDED.name,
          client_id = COALESCE(businesses.client_id, EXCLUDED.client_id),
          client_name = COALESCE(businesses.client_name, EXCLUDED.client_name),
          parent_category_id = EXCLUDED.parent_category_id,
          parent_category_name = EXCLUDED.parent_category_name,
          subcategory_id = EXCLUDED.subcategory_id,
          subcategory_name = EXCLUDED.subcategory_name,
          category_id = EXCLUDED.category_id,
          category_name = EXCLUDED.category_name,
          review_question = EXCLUDED.review_question,
          is_platform_provider = EXCLUDED.is_platform_provider,
          google_review_url = EXCLUDED.google_review_url,
          logo_url = EXCLUDED.logo_url,
          description = EXCLUDED.description,
          accent_color = EXCLUDED.accent_color,
          custom_services = EXCLUDED.custom_services,
          status = EXCLUDED.status,
          is_active = EXCLUDED.is_active,
          approval_status = EXCLUDED.approval_status,
          approved_by = COALESCE(EXCLUDED.approved_by, businesses.approved_by),
          approved_at = COALESCE(EXCLUDED.approved_at, businesses.approved_at),
          rejection_reason = EXCLUDED.rejection_reason,
          contact_email = EXCLUDED.contact_email,
          contact_phone = EXCLUDED.contact_phone,
          address = EXCLUDED.address,
          updated_at = EXCLUDED.updated_at
        RETURNING id, client_id as "clientId", client_name as "clientName",
                  name, slug, parent_category_id as "parentCategoryId",
                  parent_category_name as "parentCategoryName",
                  subcategory_id as "subcategoryId", subcategory_name as "subcategoryName",
                  category_id as "categoryId", category_name as "categoryName",
                  review_question as "reviewQuestion", is_platform_provider as "isPlatformProvider",
                  google_review_url as "googleReviewUrl", logo_url as "logoUrl",
                  description, accent_color as "accentColor", custom_services as "customServices",
                  status, is_active as "isActive",
                  approval_status as "approvalStatus", approved_by as "approvedBy",
                  approved_at as "approvedAt", rejection_reason as "rejectionReason",
                  contact_email as "contactEmail",
                  contact_phone as "contactPhone", address,
                  created_at as "createdAt", updated_at as "updatedAt";
      `;
      const insertRes = await this.pool.query(insertQuery, values);
      savedRow = insertRes.rows[0];
    }

    const saved = this.mapBusinessRow(savedRow!);

    if (recordAudit) {
      await this.addAuditLogRaw({
        businessId: saved.id,
        businessName: saved.name,
        userId,
        userRole,
        action: data.id ? "update" : "create",
        details: { name: saved.name, slug: saved.slug, approvalStatus: saved.approvalStatus },
      });
    }

    return saved;
  }

  async approveBusiness(id: string, adminUserId: string): Promise<Business | null> {
    await this.init();
    const res = await this.pool.query(
      `UPDATE businesses
       SET approval_status = 'approved',
           approved_by = $2,
           approved_at = NOW(),
           rejection_reason = NULL,
           is_active = TRUE,
           status = 'active',
           updated_at = NOW()
       WHERE id = $1 AND status != 'deleted'
       RETURNING id, client_id as "clientId", client_name as "clientName",
                 name, slug, parent_category_id as "parentCategoryId",
                 parent_category_name as "parentCategoryName",
                 subcategory_id as "subcategoryId", subcategory_name as "subcategoryName",
                 category_id as "categoryId", category_name as "categoryName",
                 review_question as "reviewQuestion", is_platform_provider as "isPlatformProvider",
                 google_review_url as "googleReviewUrl", logo_url as "logoUrl",
                 description, accent_color as "accentColor", custom_services as "customServices",
                 status, is_active as "isActive",
                 approval_status as "approvalStatus", approved_by as "approvedBy",
                 approved_at as "approvedAt", rejection_reason as "rejectionReason",
                 contact_email as "contactEmail",
                 contact_phone as "contactPhone", address,
                 created_at as "createdAt", updated_at as "updatedAt";`,
      [id, adminUserId]
    );
    if (res.rows.length === 0) return null;
    const saved = this.mapBusinessRow(res.rows[0]);

    await this.addAuditLog({
      businessId: saved.id,
      businessName: saved.name,
      userId: adminUserId,
      userRole: "admin",
      action: "approve",
      details: { slug: saved.slug },
    });

    return saved;
  }

  async rejectBusiness(
    id: string,
    adminUserId: string,
    reason?: string
  ): Promise<Business | null> {
    await this.init();
    const rejectionReason = reason?.trim() || "Rejected by Administrator";
    const res = await this.pool.query(
      `UPDATE businesses
       SET approval_status = 'rejected',
           approved_by = $2,
           approved_at = NOW(),
           rejection_reason = $3,
           is_active = FALSE,
           updated_at = NOW()
       WHERE id = $1 AND status != 'deleted'
       RETURNING id, client_id as "clientId", client_name as "clientName",
                 name, slug, parent_category_id as "parentCategoryId",
                 parent_category_name as "parentCategoryName",
                 subcategory_id as "subcategoryId", subcategory_name as "subcategoryName",
                 category_id as "categoryId", category_name as "categoryName",
                 review_question as "reviewQuestion", is_platform_provider as "isPlatformProvider",
                 google_review_url as "googleReviewUrl", logo_url as "logoUrl",
                 description, accent_color as "accentColor", custom_services as "customServices",
                 status, is_active as "isActive",
                 approval_status as "approvalStatus", approved_by as "approvedBy",
                 approved_at as "approvedAt", rejection_reason as "rejectionReason",
                 contact_email as "contactEmail",
                 contact_phone as "contactPhone", address,
                 created_at as "createdAt", updated_at as "updatedAt";`,
      [id, adminUserId, rejectionReason]
    );
    if (res.rows.length === 0) return null;
    const saved = this.mapBusinessRow(res.rows[0]);

    await this.addAuditLog({
      businessId: saved.id,
      businessName: saved.name,
      userId: adminUserId,
      userRole: "admin",
      action: "reject",
      details: { slug: saved.slug, reason: rejectionReason },
    });

    return saved;
  }

  async softDeleteBusiness(
    id: string,
    userId = "system",
    userRole: "admin" | "client" = "admin"
  ): Promise<boolean> {
    await this.init();
    if (userRole === "client") {
      const existing = await this.pool.query("SELECT client_id FROM businesses WHERE id = $1", [id]);
      if (existing.rows.length > 0 && existing.rows[0].client_id !== userId) {
        throw new Error("Unauthorized: You do not have permission to delete this business.");
      }
    }
    const res = await this.pool.query(
      `UPDATE businesses SET status = 'deleted', is_active = FALSE, updated_at = NOW() WHERE id = $1 RETURNING name`,
      [id]
    );
    if ((res.rowCount ?? 0) > 0) {
      await this.addAuditLog({
        businessId: id,
        businessName: res.rows[0]?.name,
        userId,
        userRole,
        action: "delete",
      });
      return true;
    }
    return false;
  }

  async deleteBusiness(
    id: string,
    userId = "system",
    userRole: "admin" | "client" = "admin"
  ): Promise<boolean> {
    return this.softDeleteBusiness(id, userId, userRole);
  }

  async countBusinessesByParentCategory(parentCategoryId: string): Promise<number> {
    await this.init();
    const res = await this.pool.query(
      `SELECT COUNT(*) FROM businesses WHERE parent_category_id = $1 AND status != 'deleted' AND is_active = TRUE`,
      [parentCategoryId]
    );
    return parseInt(res.rows[0].count, 10);
  }

  async countBusinessesBySubcategory(subcategoryId: string): Promise<number> {
    await this.init();
    const res = await this.pool.query(
      `SELECT COUNT(*) FROM businesses WHERE (subcategory_id = $1 OR category_id = $1) AND status != 'deleted' AND is_active = TRUE`,
      [subcategoryId]
    );
    return parseInt(res.rows[0].count, 10);
  }

  // ==========================================
  // AUDIT LOGS
  // ==========================================
  async getAuditLogs(businessId?: string): Promise<BusinessAuditLog[]> {
    await this.init();
    let query = `
      SELECT id, business_id as "businessId", business_name as "businessName",
             user_id as "userId", user_email as "userEmail", user_role as "userRole",
             action, details, timestamp
      FROM business_audit_logs
    `;
    const params: unknown[] = [];
    if (businessId) {
      query += ` WHERE business_id = $1`;
      params.push(businessId);
    }
    query += ` ORDER BY timestamp DESC LIMIT 100`;

    const res = await this.pool.query(query, params);
    return res.rows.map((r) => ({
      ...r,
      details: typeof r.details === "string" ? JSON.parse(r.details) : r.details,
      timestamp: new Date(String(r.timestamp)).toISOString(),
    }));
  }

  async addAuditLog(
    log: Omit<BusinessAuditLog, "id" | "timestamp">
  ): Promise<BusinessAuditLog> {
    await this.init();
    return this.addAuditLogRaw(log);
  }

  private async addAuditLogRaw(
    log: Omit<BusinessAuditLog, "id" | "timestamp">
  ): Promise<BusinessAuditLog> {
    const id = `audit-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const query = `
      INSERT INTO business_audit_logs (id, business_id, business_name, user_id, user_email, user_role, action, details, timestamp)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING id, business_id as "businessId", business_name as "businessName",
                user_id as "userId", user_email as "userEmail", user_role as "userRole",
                action, details, timestamp;
    `;
    const res = await this.pool.query(query, [
      id,
      log.businessId,
      log.businessName || null,
      log.userId,
      log.userEmail || null,
      log.userRole,
      log.action,
      JSON.stringify(log.details || {}),
      now,
    ]);
    const r = res.rows[0];
    return {
      ...r,
      details: typeof r.details === "string" ? JSON.parse(r.details) : r.details,
      timestamp: new Date(String(r.timestamp)).toISOString(),
    };
  }

  // ==========================================
  // LEGACY CATEGORIES
  // ==========================================
  async getAllCategories(): Promise<BusinessCategory[]> {
    const subcats = await this.getAllSubcategories();
    return subcats.map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      description: s.description,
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
        isActive: sub.isActive,
        services: sub.services,
        placeholderText: sub.placeholderText,
        createdAt: sub.createdAt,
        updatedAt: sub.updatedAt,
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

  private mapBusinessRow(row: Record<string, unknown>): Business {
    return {
      id: String(row.id),
      clientId: row.clientId ? String(row.clientId) : undefined,
      clientName: row.clientName ? String(row.clientName) : undefined,
      name: String(row.name),
      slug: String(row.slug),
      parentCategoryId: row.parentCategoryId ? String(row.parentCategoryId) : undefined,
      parentCategoryName: row.parentCategoryName ? String(row.parentCategoryName) : undefined,
      subcategoryId: row.subcategoryId ? String(row.subcategoryId) : undefined,
      subcategoryName: row.subcategoryName ? String(row.subcategoryName) : undefined,
      categoryId: row.categoryId ? String(row.categoryId) : undefined,
      categoryName: row.categoryName ? String(row.categoryName) : undefined,
      reviewQuestion: row.reviewQuestion ? String(row.reviewQuestion) : undefined,
      isPlatformProvider: Boolean(row.isPlatformProvider ?? false),
      googleReviewUrl: String(row.googleReviewUrl),
      logoUrl: row.logoUrl ? String(row.logoUrl) : undefined,
      description: row.description ? String(row.description) : undefined,
      accentColor: row.accentColor ? String(row.accentColor) : undefined,
      customServices: Array.isArray(row.customServices)
        ? (row.customServices as string[])
        : JSON.parse(String(row.customServices || "[]")),
      status: (row.status as "active" | "archived" | "deleted") || "active",
      isActive: Boolean(row.isActive ?? true),
      approvalStatus: (row.approvalStatus as "pending" | "approved" | "rejected") || "approved",
      approvedBy: row.approvedBy ? String(row.approvedBy) : undefined,
      approvedAt: row.approvedAt ? new Date(String(row.approvedAt)).toISOString() : undefined,
      rejectionReason: row.rejectionReason ? String(row.rejectionReason) : undefined,
      contactEmail: row.contactEmail ? String(row.contactEmail) : undefined,
      contactPhone: row.contactPhone ? String(row.contactPhone) : undefined,
      address: row.address ? String(row.address) : undefined,
      createdAt: new Date(String(row.createdAt)).toISOString(),
      updatedAt: new Date(String(row.updatedAt)).toISOString(),
    };
  }
}
