// Importa o framework Express para criar o servidor HTTP e as rotas da API
const express = require('express');

// Importa o driver mysql2 com suporte a Promises (permite usar async/await nas consultas SQL)
const mysql = require('mysql2/promise');

// Importa o middleware CORS para liberar requisições JSON vindas do navegador
const cors = require('cors');

// Importa o módulo nativo 'path' do Node.js para montar caminhos de pastas corretamente no Windows/Linux
const path = require('path');

// Cria a instância principal da aplicação Express
const app = express();

// Define a porta de rede em que o servidor vai escutar (http://localhost:3000)
const PORTA = 3000;

// Ativa o CORS em todas as rotas do servidor
app.use(cors());

// Ensina o Express a ler e converter automaticamente corpos de requisição no formato JSON
app.use(express.json());

// Configura a pasta 'public' para entregar os arquivos HTML, CSS e JS do site automaticamente
app.use(express.static(path.join(__dirname, 'public')));

// Cria um pool (gerenciador) de conexões com o banco de dados MySQL
const pool = mysql.createPool({
    host: 'localhost',          // Endereço do servidor MySQL (sua própria máquina)
    user: 'root',               // Usuário do MySQL (padrão é 'root')
    password: 'Caua@180807',    // Senha do seu MySQL
    database: 'helpdesk_ti'     // Nome exato do banco criado no MySQL Workbench
});

// ============================================================================
// ROTA 1: LOGIN DE USUÁRIO (POST /api/login)
// Recebe e-mail e senha em JSON, valida no MySQL e devolve o perfil do usuário
// ============================================================================
app.post('/api/login', async (req, res) => {
    // Extrai 'email' e 'senha' enviados pelo formulário no corpo JSON da requisição
    const { email, senha } = req.body;

    try {
        // Executa uma consulta segura (?) no MySQL buscando o usuário correspondente
        const [linhas] = await pool.query(
            'SELECT id, nome, email, departamento, perfil FROM usuarios WHERE email = ? AND senha = ?',
            [email, senha]
        );

        // Se o array 'linhas' vier vazio, o e-mail ou a senha estão incorretos
        if (linhas.length === 0) {
            return res.status(401).json({ erro: 'E-mail ou senha inválidos.' });
        }

        // Devolve status 200 (OK) e os dados do usuário encontrado em formato JSON
        res.json({ usuario: linhas[0] });
    } catch (erro) {
        // Caso o MySQL esteja desligado ou a senha do banco esteja errada, retorna erro 500
        res.status(500).json({ erro: 'Erro interno no servidor: ' + erro.message });
    }
});

// ============================================================================
// ROTA 2: LISTAR CHAMADOS (GET /api/chamados)
// Devolve todos os chamados para o Admin T.I. ou apenas os do próprio Usuário
// ============================================================================
app.get('/api/chamados', async (req, res) => {
    // Lê os parâmetros enviados na URL (ex: /api/chamados?perfil=usuario&usuario_id=1)
    const { perfil, usuario_id } = req.query;

    try {
        // Monta o SQL unindo 'chamados' (c) com 'usuarios' (u) para trazer o nome e setor de quem abriu
        let sql = `
            SELECT c.*, u.nome AS nome_usuario, u.departamento 
            FROM chamados c
            INNER JOIN usuarios u ON c.usuario_id = u.id
        `;
        // Array que guarda os valores dos filtros dinâmicos
        const parametros = [];

        // Se o perfil NÃO for 'admin', filtra para mostrar somente os chamados daquele usuário
        if (perfil !== 'admin') {
            sql += ' WHERE c.usuario_id = ?';
            parametros.push(usuario_id);
        }

        // Ordena do chamado mais recente (maior ID) para o mais antigo
        sql += ' ORDER BY c.id DESC';

        // Executa a query no MySQL
        const [chamados] = await pool.query(sql, parametros);

        // Retorna a lista de chamados em formato JSON para o navegador
        res.json(chamados);
    } catch (erro) {
        res.status(500).json({ erro: 'Erro ao buscar chamados: ' + erro.message });
    }
});

// ============================================================================
// ROTA 3: ABRIR NOVO CHAMADO - VISÃO USUÁRIO (POST /api/chamados)
// Recebe os dados do formulário em JSON e grava um novo ticket no MySQL
// ============================================================================
app.post('/api/chamados', async (req, res) => {
    // Desestrutura os campos enviados pelo frontend no corpo JSON
    const { titulo, categoria, prioridade, descricao, usuario_id } = req.body;

    // Verifica se algum campo obrigatório veio vazio antes de tentar gravar no banco
    if (!titulo || !categoria || !prioridade || !descricao || !usuario_id) {
        return res.status(400).json({ erro: 'Preencha todos os campos obrigatórios.' });
    }

    try {
        // Insere o chamado na tabela (status e data_abertura são preenchidos automaticamente pelo MySQL)
        const [resultado] = await pool.query(
            'INSERT INTO chamados (titulo, categoria, prioridade, descricao, usuario_id) VALUES (?, ?, ?, ?, ?)',
            [titulo, categoria, prioridade, descricao, usuario_id]
        );

        // Retorna status 201 (Created) com o número de protocolo (insertId) gerado pelo banco
        res.status(201).json({
            mensagem: 'Chamado aberto com sucesso!',
            id: resultado.insertId
        });
    } catch (erro) {
        res.status(500).json({ erro: 'Erro ao criar chamado: ' + erro.message });
    }
});

// ============================================================================
// ROTA 4: ATUALIZAR / RESPONDER CHAMADO - VISÃO ADMIN T.I. (PUT /api/chamados/:id)
// Permite que o técnico altere o status, assuma o chamado e escreva a solução
// ============================================================================
app.put('/api/chamados/:id', async (req, res) => {
    // Captura o ID do chamado direto da URL (ex: /api/chamados/2 -> id = 2)
    const { id } = req.params;

    // Captura os novos dados enviados pelo técnico de T.I. em JSON
    const { status, solucao_ti, tecnico_responsavel } = req.body;

    try {
        // Atualiza os três campos no registro correspondente da tabela 'chamados'
        await pool.query(
            'UPDATE chamados SET status = ?, solucao_ti = ?, tecnico_responsavel = ? WHERE id = ?',
            [status, solucao_ti, tecnico_responsavel, id]
        );

        // Devolve confirmação em JSON
        res.json({ mensagem: 'Chamado atualizado pela equipe de T.I.!' });
    } catch (erro) {
        res.status(500).json({ erro: 'Erro ao atualizar chamado: ' + erro.message });
    }
});

// ============================================================================
// ROTA 5: EXCLUIR CHAMADO - VISÃO ADMIN T.I. (DELETE /api/chamados/:id)
// Remove permanentemente um chamado do MySQL
// ============================================================================
app.delete('/api/chamados/:id', async (req, res) => {
    // Captura o ID do chamado passado na URL
    const { id } = req.params;

    try {
        // Executa o comando DELETE no banco de dados
        await pool.query('DELETE FROM chamados WHERE id = ?', [id]);

        // Devolve confirmação em JSON
        res.json({ mensagem: 'Chamado excluído com sucesso.' });
    } catch (erro) {
        res.status(500).json({ erro: 'Erro ao excluir chamado: ' + erro.message });
    }
});

// Coloca o servidor no ar na porta 3000 e exibe o endereço no terminal
app.listen(PORTA, () => {
    console.log(`Servidor Help-Desk rodando em: http://localhost:${PORTA}`);
});