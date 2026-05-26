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