-- database/schema.sql - Schema do banco de dados Smart Audit
CREATE DATABASE IF NOT EXISTS isa2;
USE isa2;

-- Tabela de checklists
CREATE TABLE IF NOT EXISTS checklists (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Tabela de itens do checklist
CREATE TABLE IF NOT EXISTS checklist_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    checklist_id INT NOT NULL,
    title VARCHAR(500) NOT NULL,
    type ENUM('text', 'textarea', 'select', 'radio', 'checkbox', 'date', 'number', 'email', 'url') NOT NULL,
    options JSON,
    required BOOLEAN DEFAULT FALSE,
    order_index INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (checklist_id) REFERENCES checklists(id) ON DELETE CASCADE
);

-- Tabela de auditorias realizadas
CREATE TABLE IF NOT EXISTS audits (
    id INT AUTO_INCREMENT PRIMARY KEY,
    checklist_id INT NOT NULL,
    auditor_name VARCHAR(255) NOT NULL,
    sector VARCHAR(255),
    supplier VARCHAR(255),
    production_line VARCHAR(255),
    audit_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (checklist_id) REFERENCES checklists(id) ON DELETE CASCADE
);

-- Tabela de respostas das auditorias
CREATE TABLE IF NOT EXISTS audit_responses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    audit_id INT NOT NULL,
    checklist_item_id INT NOT NULL,
    response_value TEXT,
    observations TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (audit_id) REFERENCES audits(id) ON DELETE CASCADE,
    FOREIGN KEY (checklist_item_id) REFERENCES checklist_items(id) ON DELETE CASCADE
);

-- Índices para melhor performance
CREATE INDEX idx_checklists_category ON checklists(category);
CREATE INDEX idx_audits_sector ON audits(sector);
CREATE INDEX idx_audits_supplier ON audits(supplier);
CREATE INDEX idx_audits_production_line ON audits(production_line);
CREATE INDEX idx_audits_audit_date ON audits(audit_date);