// server.js - Arquivo principal do servidor Smart Audit
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const mysql = require('mysql2/promise');
const multer = require('multer');
const fs = require('fs').promises;

const app = express();
const PORT = process.env.PORT || 3000;

// Configuração do multer para upload de arquivos
const storage = multer.diskStorage({
    destination: async function (req, file, cb) {
        const uploadDir = path.join(__dirname, 'uploads');
        try {
            await fs.access(uploadDir);
        } catch {
            await fs.mkdir(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        // Gerar nome único para o arquivo
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const extension = path.extname(file.originalname);
        const filename = file.fieldname + '-' + uniqueSuffix + extension;
        cb(null, filename);
    }
});

const upload = multer({ 
    storage: storage,
    limits: {
        fileSize: 50 * 1024 * 1024 // 50MB
    },
    fileFilter: function (req, file, cb) {
        // Aceitar todos os tipos de arquivo
        cb(null, true);
    }
});

// Configuração do middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Configuração do banco de dados
const dbConfig = {
    host: 'localhost',
    user: 'root',
    password: '', 
    database: 'isa2'
};

let db;

// Inicializar conexão com banco
async function initDatabase() {
    try {
        db = await mysql.createConnection(dbConfig);
        console.log('Conectado ao MySQL!');
    } catch (error) {
        console.error('Erro ao conectar com o banco:', error);
        process.exit(1);
    }
}

// Rotas para servir páginas HTML
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'index.html'));
});

app.get('/checklists', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'checklists.html'));
});

app.get('/audits', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'audits.html'));
});

app.get('/reports', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'reports.html'));
});

app.get('/create-checklist', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'create-checklist.html'));
});

app.get('/edit-checklist/:id', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'edit-checklist.html'));
});

app.get('/audit/:id', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'audit.html'));
});

// API Routes - Dashboard
app.get('/api/dashboard/stats', async (req, res) => {
    try {
        const [audits] = await db.execute('SELECT COUNT(*) as total FROM audits');
        const [checklists] = await db.execute('SELECT COUNT(*) as total FROM checklists');
        const [nonConformities] = await db.execute('SELECT COUNT(*) as total FROM audit_responses WHERE response_value = "Não Conforme"');
        const [conformityRate] = await db.execute(`
            SELECT 
                ROUND(
                    (COUNT(CASE WHEN response_value = 'Conforme' THEN 1 END) / COUNT(*)) * 100, 2
                ) as rate 
            FROM audit_responses
        `);

        res.json({
            totalAudits: audits[0].total,
            totalChecklists: checklists[0].total,
            nonConformities: nonConformities[0].total,
            conformityRate: conformityRate[0].rate || 0
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/dashboard/worst-sectors', async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT 
                a.sector,
                COUNT(ar.id) as total_items,
                COUNT(CASE WHEN ar.response_value = 'Não Conforme' THEN 1 END) as non_conformities,
                ROUND((COUNT(CASE WHEN ar.response_value = 'Não Conforme' THEN 1 END) / COUNT(ar.id)) * 100, 2) as non_conformity_rate
            FROM audits a
            LEFT JOIN audit_responses ar ON a.id = ar.audit_id
            WHERE a.sector IS NOT NULL AND a.sector != ''
            GROUP BY a.sector
            HAVING COUNT(ar.id) > 0
            ORDER BY non_conformity_rate DESC
            LIMIT 5
        `);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/dashboard/worst-suppliers', async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT 
                a.supplier,
                COUNT(ar.id) as total_items,
                COUNT(CASE WHEN ar.response_value = 'Não Conforme' THEN 1 END) as non_conformities,
                ROUND((COUNT(CASE WHEN ar.response_value = 'Não Conforme' THEN 1 END) / COUNT(ar.id)) * 100, 2) as non_conformity_rate
            FROM audits a
            LEFT JOIN audit_responses ar ON a.id = ar.audit_id
            WHERE a.supplier IS NOT NULL AND a.supplier != ''
            GROUP BY a.supplier
            HAVING COUNT(ar.id) > 0
            ORDER BY non_conformity_rate DESC
            LIMIT 5
        `);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// API Routes - Checklists CRUD
app.get('/api/checklists', async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT 
                c.*,
                COUNT(ci.id) as total_items
            FROM checklists c
            LEFT JOIN checklist_items ci ON c.id = ci.checklist_id
            GROUP BY c.id
            ORDER BY c.created_at DESC
        `);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/checklists/:id', async (req, res) => {
    try {
        const [checklist] = await db.execute('SELECT * FROM checklists WHERE id = ?', [req.params.id]);
        const [items] = await db.execute('SELECT * FROM checklist_items WHERE checklist_id = ? ORDER BY order_index', [req.params.id]);
        
        if (checklist.length === 0) {
            return res.status(404).json({ error: 'Checklist não encontrado' });
        }

        res.json({
            ...checklist[0],
            items: items
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/checklists', async (req, res) => {
    try {
        const { title, description, category, items } = req.body;
        
        const [result] = await db.execute(
            'INSERT INTO checklists (title, description, category, created_at) VALUES (?, ?, ?, NOW())',
            [title, description, category]
        );

        const checklistId = result.insertId;

        // Inserir itens do checklist
        if (items && items.length > 0) {
            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                await db.execute(
                    'INSERT INTO checklist_items (checklist_id, title, type, options, required, order_index) VALUES (?, ?, ?, ?, ?, ?)',
                    [checklistId, item.title, item.type, JSON.stringify(item.options || []), item.required, i]
                );
            }
        }

        res.status(201).json({ id: checklistId, message: 'Checklist criado com sucesso' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/checklists/:id', async (req, res) => {
    try {
        const { title, description, category, items } = req.body;
        
        await db.execute(
            'UPDATE checklists SET title = ?, description = ?, category = ?, updated_at = NOW() WHERE id = ?',
            [title, description, category, req.params.id]
        );

        // Remover itens existentes
        await db.execute('DELETE FROM checklist_items WHERE checklist_id = ?', [req.params.id]);

        // Inserir novos itens
        if (items && items.length > 0) {
            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                await db.execute(
                    'INSERT INTO checklist_items (checklist_id, title, type, options, required, order_index) VALUES (?, ?, ?, ?, ?, ?)',
                    [req.params.id, item.title, item.type, JSON.stringify(item.options || []), item.required, i]
                );
            }
        }

        res.json({ message: 'Checklist atualizado com sucesso' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/checklists/:id', async (req, res) => {
    try {
        await db.execute('DELETE FROM checklist_items WHERE checklist_id = ?', [req.params.id]);
        await db.execute('DELETE FROM checklists WHERE id = ?', [req.params.id]);
        res.json({ message: 'Checklist removido com sucesso' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// API Routes - Auditorias
app.post('/api/audits', async (req, res) => {
    try {
        const { checklistId, auditorName, sector, supplier, productionLine, procedures, responses } = req.body;
        
        const [result] = await db.execute(
            'INSERT INTO audits (checklist_id, auditor_name, sector, supplier, production_line, procedures, audit_date, created_at) VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())',
            [checklistId, auditorName, sector, supplier, productionLine, procedures]
        );

        const auditId = result.insertId;

        // Inserir respostas
        if (responses && responses.length > 0) {
            for (const response of responses) {
                await db.execute(
                    'INSERT INTO audit_responses (audit_id, checklist_item_id, response_value, observations) VALUES (?, ?, ?, ?)',
                    [auditId, response.itemId, response.value, response.observations || '']
                );
            }
        }

        res.status(201).json({ id: auditId, message: 'Auditoria salva com sucesso' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/audits', async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT 
                a.*,
                c.title as checklist_title,
                c.category as checklist_category,
                COUNT(ar.id) as total_responses
            FROM audits a
            LEFT JOIN checklists c ON a.checklist_id = c.id
            LEFT JOIN audit_responses ar ON a.id = ar.audit_id
            GROUP BY a.id
            ORDER BY a.audit_date DESC
        `);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/audits/:id', async (req, res) => {
    try {
        const [audit] = await db.execute(`
            SELECT 
                a.*,
                c.title as checklist_title,
                c.category as checklist_category
            FROM audits a
            LEFT JOIN checklists c ON a.checklist_id = c.id
            WHERE a.id = ?
        `, [req.params.id]);
        
        if (audit.length === 0) {
            return res.status(404).json({ error: 'Auditoria não encontrada' });
        }

        const [responses] = await db.execute(`
            SELECT 
                ar.*,
                ci.title as question_title
            FROM audit_responses ar
            LEFT JOIN checklist_items ci ON ar.checklist_item_id = ci.id
            WHERE ar.audit_id = ?
            ORDER BY ci.order_index
        `, [req.params.id]);
        
        res.json({
            ...audit[0],
            responses: responses
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/audits/:id', async (req, res) => {
    try {
        await db.execute('DELETE FROM audit_responses WHERE audit_id = ?', [req.params.id]);
        await db.execute('DELETE FROM audits WHERE id = ?', [req.params.id]);
        res.json({ message: 'Auditoria removida com sucesso' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// API Routes - Relatórios
app.get('/api/reports', async (req, res) => {
    try {
        const { period, sector, supplier, checklist } = req.query;
        
        // Construir filtros
        let whereClause = 'WHERE 1=1';
        const params = [];
        
        if (period && period !== 'custom') {
            whereClause += ' AND a.audit_date >= DATE_SUB(NOW(), INTERVAL ? DAY)';
            params.push(parseInt(period));
        }
        
        if (sector) {
            whereClause += ' AND a.sector = ?';
            params.push(sector);
        }
        
        if (supplier) {
            whereClause += ' AND a.supplier = ?';
            params.push(supplier);
        }
        
        if (checklist) {
            whereClause += ' AND a.checklist_id = ?';
            params.push(checklist);
        }

        // Dados básicos
        const [basicStats] = await db.execute(`
            SELECT 
                COUNT(DISTINCT a.id) as totalAudits,
                COUNT(ar.id) as totalResponses,
                COUNT(CASE WHEN ar.response_value IN ('Conforme', 'Sim') THEN 1 END) as conformeResponses,
                COUNT(CASE WHEN ar.response_value IN ('Não Conforme', 'Não') THEN 1 END) as nonConformities
            FROM audits a
            LEFT JOIN audit_responses ar ON a.id = ar.audit_id
            ${whereClause}
        `, params);

        const stats = basicStats[0];
        const conformityRate = stats.totalResponses > 0 ? 
            (stats.conformeResponses / stats.totalResponses) * 100 : 0;

        // Dados por setor
        const [sectorData] = await db.execute(`
            SELECT 
                a.sector,
                COUNT(ar.id) as total_responses,
                COUNT(CASE WHEN ar.response_value IN ('Conforme', 'Sim') THEN 1 END) as conforme_responses
            FROM audits a
            LEFT JOIN audit_responses ar ON a.id = ar.audit_id
            ${whereClause} AND a.sector IS NOT NULL
            GROUP BY a.sector
            ORDER BY conforme_responses DESC
        `, params);

        // Dados por fornecedor
        const [supplierData] = await db.execute(`
            SELECT 
                a.supplier,
                COUNT(ar.id) as total_responses,
                COUNT(CASE WHEN ar.response_value IN ('Conforme', 'Sim') THEN 1 END) as conforme_responses
            FROM audits a
            LEFT JOIN audit_responses ar ON a.id = ar.audit_id
            ${whereClause} AND a.supplier IS NOT NULL
            GROUP BY a.supplier
            ORDER BY conforme_responses DESC
        `, params);

        res.json({
            totalAudits: stats.totalAudits,
            conformityRate: conformityRate,
            nonConformities: stats.nonConformities,
            avgScore: conformityRate,
            sectorData: {
                labels: sectorData.map(s => s.sector),
                values: sectorData.map(s => s.total_responses > 0 ? 
                    (s.conforme_responses / s.total_responses) * 100 : 0)
            },
            supplierData: {
                labels: supplierData.map(s => s.supplier),
                values: supplierData.map(s => s.total_responses > 0 ? 
                    (s.conforme_responses / s.total_responses) * 100 : 0)
            },
            distributionData: {
                values: [stats.conformeResponses, stats.nonConformities, 0]
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// API Routes - Plano de Ação (mock data para demonstração)
app.get('/api/action-plan', async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT * FROM action_plan 
            ORDER BY 
                CASE priority 
                    WHEN 'critica' THEN 1 
                    WHEN 'alta' THEN 2 
                    WHEN 'media' THEN 3 
                    WHEN 'baixa' THEN 4 
                END,
                deadline ASC
        `);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/action-plan', async (req, res) => {
    try {
        const { title, description, responsible, deadline, priority } = req.body;
        
        const [result] = await db.execute(
            'INSERT INTO action_plan (title, description, responsible, deadline, priority, status, created_at) VALUES (?, ?, ?, ?, ?, ?, NOW())',
            [title, description, responsible, deadline, priority, 'pendente']
        );
        
        res.status(201).json({ id: result.insertId, message: 'Ação criada com sucesso' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/action-plan/:id', async (req, res) => {
    try {
        const { title, description, responsible, deadline, priority } = req.body;
        
        await db.execute(
            'UPDATE action_plan SET title = ?, description = ?, responsible = ?, deadline = ?, priority = ?, updated_at = NOW() WHERE id = ?',
            [title, description, responsible, deadline, priority, req.params.id]
        );
        
        res.json({ message: 'Ação atualizada com sucesso' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.patch('/api/action-plan/:id/status', async (req, res) => {
    try {
        const { status } = req.body;
        
        await db.execute(
            'UPDATE action_plan SET status = ?, updated_at = NOW() WHERE id = ?',
            [status, req.params.id]
        );
        
        res.json({ message: 'Status atualizado com sucesso' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/action-plan/:id', async (req, res) => {
    try {
        await db.execute('DELETE FROM action_plan WHERE id = ?', [req.params.id]);
        res.json({ message: 'Ação removida com sucesso' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Inicializar servidor
async function startServer() {
    await initDatabase();
    
    app.listen(PORT, () => {
        console.log(`🚀 ISA rodando na porta ${PORT}`);
        console.log(`📊 Dashboard: http://localhost:${PORT}`);
        console.log(`📋 Checklists: http://localhost:${PORT}/checklists`);
    });
}

startServer();