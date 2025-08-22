-- database/action_plan_table.sql - Tabela para plano de ação
USE isa2;

-- Tabela de plano de ação
CREATE TABLE IF NOT EXISTS action_plan (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    responsible VARCHAR(255) NOT NULL,
    deadline DATE NOT NULL,
    priority ENUM('baixa', 'media', 'alta', 'critica') DEFAULT 'media',
    status ENUM('pendente', 'em-andamento', 'concluida', 'atrasada') DEFAULT 'pendente',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Índices para melhor performance
CREATE INDEX idx_action_plan_status ON action_plan(status);
CREATE INDEX idx_action_plan_priority ON action_plan(priority);
CREATE INDEX idx_action_plan_deadline ON action_plan(deadline);
CREATE INDEX idx_action_plan_responsible ON action_plan(responsible);

