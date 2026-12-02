-- Apaga o banco antigo caso exista para evitar conflito de tabelas
DROP DATABASE IF EXISTS helpdesk_ti;

-- Cria o banco de dados com suporte a acentos e cedilha
CREATE DATABASE helpdesk_ti
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

-- Seleciona o banco recém-criado
USE helpdesk_ti;

-- Cria a tabela de usuários (colaboradores comuns e técnicos de T.I.)
CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    senha VARCHAR(100) NOT NULL,
    departamento VARCHAR(60) NOT NULL,
    perfil ENUM('usuario', 'admin') NOT NULL DEFAULT 'usuario'
);

-- Cria a tabela de chamados vinculada ao usuário solicitante
CREATE TABLE chamados (
    id INT AUTO_INCREMENT PRIMARY KEY,
    titulo VARCHAR(150) NOT NULL,
    categoria ENUM('Hardware', 'Software', 'Rede', 'Acesso') NOT NULL,
    prioridade ENUM('Baixa', 'Media', 'Alta') NOT NULL DEFAULT 'Media',
    descricao TEXT NOT NULL,
    status ENUM('Aberto', 'Em Andamento', 'Resolvido') NOT NULL DEFAULT 'Aberto',
    solucao_ti TEXT NULL,
    tecnico_responsavel VARCHAR(100) DEFAULT 'Não atribuído',
    usuario_id INT NOT NULL,
    data_abertura TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

-- Insere os dois usuários iniciais de teste (ID 1 = Usuário, ID 2 = Admin T.I.)
INSERT INTO usuarios (nome, email, senha, departamento, perfil) VALUES
('Carlos Silva', 'carlos@empresa.com', '1234', 'Financeiro', 'usuario'),
('Técnico T.I.', 'admin@ti.com', '1234', 'Infraestrutura e Suporte', 'admin');

-- Insere dois chamados de exemplo vinculados ao usuário 1
INSERT INTO chamados (titulo, categoria, prioridade, descricao, status, solucao_ti, tecnico_responsavel, usuario_id) VALUES
('Computador não liga após queda de energia', 'Hardware', 'Alta', 'Ao apertar o botão power, o LED pisca mas o monitor não dá vídeo.', 'Aberto', NULL, 'Não atribuído', 1),
('Solicitação de instalação do Pacote Office', 'Software', 'Baixa', 'Preciso do Excel liberado na minha máquina nova.', 'Resolvido', 'Licença vinculada e pacote instalado remotamente.', 'Técnico T.I.', 1);