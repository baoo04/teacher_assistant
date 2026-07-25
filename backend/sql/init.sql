-- EduCopilot MySQL Schema
-- Compatible with MySQL 8.0+ / MySQL Workbench

SET NAMES utf8mb4;
SET CHARACTER SET utf8mb4;

CREATE DATABASE IF NOT EXISTS educopilot
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE educopilot;

-- -----------------------------------------------------
-- Table: users (giáo viên)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            CHAR(36)      NOT NULL PRIMARY KEY,
  name          VARCHAR(150)  NOT NULL,
  email         VARCHAR(191)  NOT NULL,
  password      VARCHAR(255)  NOT NULL,
  school        VARCHAR(255)  NOT NULL DEFAULT '',
  subject       VARCHAR(100)  NOT NULL DEFAULT '',
  avatar        VARCHAR(500)  NOT NULL DEFAULT '',
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_subject (subject)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------
-- Table: documents (kho học liệu số)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS documents (
  id            CHAR(36)      NOT NULL PRIMARY KEY,
  user_id       CHAR(36)      NOT NULL,
  title         VARCHAR(255)  NOT NULL,
  original_name VARCHAR(255)  NOT NULL,
  filename      VARCHAR(255)  NOT NULL,
  mime_type     VARCHAR(120)  NULL,
  file_size     BIGINT        NOT NULL DEFAULT 0,
  subject       VARCHAR(100)  NOT NULL DEFAULT 'Chung',
  grade         VARCHAR(50)   NOT NULL DEFAULT 'Chung',
  content       LONGTEXT      NULL,
  summary       TEXT          NULL,
  status        VARCHAR(30)   NOT NULL DEFAULT 'ready',
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_documents_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  KEY idx_documents_user (user_id),
  KEY idx_documents_subject (subject),
  KEY idx_documents_grade (grade),
  KEY idx_documents_created (created_at),
  FULLTEXT KEY ft_documents_search (title, summary)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------
-- Table: chunks (đoạn kiến thức RAG)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS chunks (
  id            CHAR(36)      NOT NULL PRIMARY KEY,
  document_id   CHAR(36)      NOT NULL,
  user_id       CHAR(36)      NOT NULL,
  chunk_index   INT           NOT NULL DEFAULT 0,
  content       TEXT          NOT NULL,
  page_hint     VARCHAR(100)  NOT NULL DEFAULT '',
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_chunks_document
    FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
  CONSTRAINT fk_chunks_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  KEY idx_chunks_user (user_id),
  KEY idx_chunks_document (document_id),
  FULLTEXT KEY ft_chunks_content (content)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------
-- Table: lesson_plans (giáo án CV 5512)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS lesson_plans (
  id            CHAR(36)      NOT NULL PRIMARY KEY,
  user_id       CHAR(36)      NOT NULL,
  title         VARCHAR(255)  NOT NULL,
  subject       VARCHAR(100)  NULL,
  grade         VARCHAR(50)   NULL,
  duration      TINYINT       NOT NULL DEFAULT 1,
  difficulty    VARCHAR(50)   NOT NULL DEFAULT 'trung bình',
  topic         VARCHAR(255)  NULL,
  content       LONGTEXT      NOT NULL,
  sources       JSON          NULL,
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_lesson_plans_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  KEY idx_lesson_plans_user (user_id),
  KEY idx_lesson_plans_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------
-- Table: exams (đề thi theo ma trận)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS exams (
  id            CHAR(36)      NOT NULL PRIMARY KEY,
  user_id       CHAR(36)      NOT NULL,
  title         VARCHAR(255)  NOT NULL,
  subject       VARCHAR(100)  NULL,
  grade         VARCHAR(50)   NULL,
  exam_type     VARCHAR(50)   NOT NULL DEFAULT '15 phút',
  question_type VARCHAR(50)   NOT NULL DEFAULT 'trắc nghiệm',
  matrix        JSON          NULL,
  content       LONGTEXT      NOT NULL,
  sources       JSON          NULL,
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_exams_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  KEY idx_exams_user (user_id),
  KEY idx_exams_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------
-- Table: chat_messages (chatbot giáo vụ)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS chat_messages (
  id            CHAR(36)      NOT NULL PRIMARY KEY,
  user_id       CHAR(36)      NOT NULL,
  role          ENUM('user', 'assistant', 'system') NOT NULL,
  content       LONGTEXT      NOT NULL,
  sources       JSON          NULL,
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_chat_messages_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  KEY idx_chat_user (user_id),
  KEY idx_chat_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
