const express = require("express");
const pool = require("./db");
const app = express();
const PORT = 3000;

const EXPIRACAO_MINUTOS = 30;

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

async function initDB() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS carrinho (
                id SERIAL PRIMARY KEY,
                client_id VARCHAR(50) NOT NULL,
                nome VARCHAR(100) NOT NULL,
                preco DECIMAL(10,2) NOT NULL,
                quantidade DECIMAL(10,2) NOT NULL,
                criado_em TIMESTAMP DEFAULT NOW(),
                expira_em TIMESTAMP NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_carrinho_client_id ON carrinho(client_id);
            CREATE INDEX IF NOT EXISTS idx_carrinho_expira_em ON carrinho(expira_em);
        `);
        console.log("✅ Tabela 'carrinho' verificada/criada com sucesso");
    } catch (err) {
        console.error("❌ Erro ao inicializar banco:", err.message);
        console.log("🔄 Tentando novamente em 3 segundos...");
        await new Promise(r => setTimeout(r, 3000));
        return initDB();
    }
}

initDB().then(() => {
    setInterval(async () => {
        try {
            const result = await pool.query("DELETE FROM carrinho WHERE expira_em < NOW()");
            if (result.rowCount > 0) {
                console.log(`${result.rowCount} item(ns) expirado(s) removido(s) do carrinho`);
            }
        } catch (err) {
            console.error("Erro ao limpar itens expirados:", err.message);
        }
    }, 60 * 1000);
});

app.get("/", (req, res) => {
    res.json({
        servico: "Microserviço de Carrinho",
        status: "online",
        expiracao: `${EXPIRACAO_MINUTOS} minutos`,
        rotas: {
            "POST /adicionar": "Adiciona um produto ao carrinho",
            "GET /carrinho/:idCliente": "Lista os itens do carrinho de um cliente",
            "DELETE /remover/:id": "Remove um item do carrinho pelo ID",
        },
    });
});

app.post("/adicionar", async (req, res) => {
    try {
        const { idCliente, nome, quantidade, preco } = req.body;

        if (!idCliente || !nome || !quantidade || !preco) {
            return res.status(400).json({
                erro: "Todos os campos são obrigatórios.",
                campos: { idCliente, nome, quantidade, preco },
            });
        }

        const quantidadeNum = parseFloat(quantidade.toString().replace(",", "."));
        const precoNum = parseFloat(preco.toString().replace(",", "."));

        if (isNaN(quantidadeNum) || isNaN(precoNum) || quantidadeNum <= 0 || precoNum <= 0) {
            return res.status(400).json({
                erro: "Quantidade e preço devem ser números positivos.",
            });
        }

        const expiraEm = new Date(Date.now() + EXPIRACAO_MINUTOS * 60 * 1000);

        const result = await pool.query(
            `INSERT INTO carrinho (client_id, nome, preco, quantidade, expira_em)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [idCliente, nome, precoNum, quantidadeNum, expiraEm]
        );

        res.status(201).json({
            mensagem: "Produto adicionado ao carrinho com sucesso.",
            item: result.rows[0],
        });
    } catch (err) {
        console.error("Erro ao adicionar produto:", err.message);
        res.status(500).json({ erro: "Erro interno ao adicionar produto." });
    }
});

app.get("/carrinho/:idCliente", async (req, res) => {
    try {
        const { idCliente } = req.params;

        await pool.query("DELETE FROM carrinho WHERE expira_em < NOW()");

        const result = await pool.query(
            `SELECT id, nome, preco, quantidade, criado_em, expira_em,
                    (preco * quantidade) AS subtotal
             FROM carrinho
             WHERE client_id = $1
             ORDER BY criado_em DESC`,
            [idCliente]
        );

        const itens = result.rows;
        const total = itens.reduce((acc, item) => acc + parseFloat(item.subtotal), 0);

        res.json({
            cliente: idCliente,
            quantidadeItens: itens.length,
            total: total.toFixed(2),
            expiracaoMinutos: EXPIRACAO_MINUTOS,
            itens,
        });
    } catch (err) {
        console.error("Erro ao carregar carrinho:", err.message);
        res.status(500).json({ erro: "Erro interno ao carregar o carrinho." });
    }
});

app.delete("/remover/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const item = await pool.query("SELECT * FROM carrinho WHERE id = $1", [id]);

        if (item.rows.length === 0) {
            return res.status(404).json({ erro: "Item não encontrado no carrinho." });
        }

        await pool.query("DELETE FROM carrinho WHERE id = $1", [id]);

        res.json({
            mensagem: "Item removido do carrinho.",
            itemRemovido: item.rows[0],
        });
    } catch (err) {
        console.error("Erro ao remover item:", err.message);
        res.status(500).json({ erro: "Erro ao remover item do carrinho." });
    }
});

app.listen(PORT, () => {
    console.log(`Rodando em http://localhost:${PORT}`);
});