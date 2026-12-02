// Armazena os dados do usuário autenticado (id, nome, email, departamento, perfil)
let usuarioLogado = null;

// Armazena a lista de chamados recebida do MySQL em formato de array de objetos
let listaChamadosAtual = [];

// Aguarda o HTML carregar completamente antes de executar o código inicial
document.addEventListener('DOMContentLoaded', () => {
    // Verifica se já existe uma sessão salva no navegador (para não deslogar ao dar F5)
    const sessaoSalva = localStorage.getItem('usuarioHelpDesk');

    if (sessaoSalva) {
        // Converte a string JSON salva no localStorage de volta para objeto JavaScript
        usuarioLogado = JSON.parse(sessaoSalva);
        iniciarInterfacePorPerfil();
    }
});

// Preenche automaticamente os inputs de login ao clicar nos botões de teste
function preencherLogin(email, senha) {
    document.getElementById('login-email').value = email;
    document.getElementById('login-senha').value = senha;
}

// ============================================================================
// 1. AUTENTICAÇÃO (LOGIN E LOGOUT)
// ============================================================================
document.getElementById('form-login').addEventListener('submit', async (evento) => {
    // Impede o recarregamento padrão da página ao enviar o formulário
    evento.preventDefault();

    // Lê os valores digitados nos campos de e-mail e senha
    const email = document.getElementById('login-email').value;
    const senha = document.getElementById('login-senha').value;

    try {
        // Envia uma requisição HTTP POST para a rota /api/login do server.js
        const resposta = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }, // Avisa o servidor que o envio é JSON
            body: JSON.stringify({ email, senha })            // Converte o objeto JS em texto JSON
        });

        // Lê a resposta JSON enviada pelo servidor
        const dados = await resposta.json();

        // Se o status HTTP não for 200 (ex: 401 senha incorreta), mostra o erro
        if (!resposta.ok) {
            alert(dados.erro);
            return;
        }

        // Salva os dados do usuário na memória e no localStorage do navegador
        usuarioLogado = dados.usuario;
        localStorage.setItem('usuarioHelpDesk', JSON.stringify(usuarioLogado));

        // Abre a interface correspondente ('usuario' ou 'admin')
        iniciarInterfacePorPerfil();
    } catch (erro) {
        alert('Erro ao conectar com o servidor. Verifique se o node server.js está rodando.');
    }
});

// Controla qual painel aparece na tela de acordo com a coluna 'perfil' do MySQL
function iniciarInterfacePorPerfil() {
    // Oculta a tela de login e exibe a barra superior
    document.getElementById('tela-login').classList.add('oculto');
    document.getElementById('navbar').classList.remove('oculto');

    // Escreve o nome e o setor do usuário na barra superior
    document.getElementById('info-usuario-logado').textContent =
        `${usuarioLogado.nome} (${usuarioLogado.departamento})`;

    // Se o perfil vindo do banco for 'admin', libera a visão da equipe de T.I.
    if (usuarioLogado.perfil === 'admin') {
        document.getElementById('badge-perfil').textContent = 'MODO ADMIN • EQUIPE T.I.';
        document.getElementById('tela-admin').classList.remove('oculto');
        document.getElementById('tela-usuario').classList.add('oculto');
    } else {
        // Caso contrário, libera apenas a visão de abertura/acompanhamento do colaborador
        document.getElementById('badge-perfil').textContent = 'VISÃO DO COLABORADOR';
        document.getElementById('tela-usuario').classList.remove('oculto');
        document.getElementById('tela-admin').classList.add('oculto');
    }

    // Carrega os chamados do banco de dados assim que o painel abre
    carregarChamados();
}

// Limpa os dados da sessão e retorna para a tela de login
function fazerLogout() {
    localStorage.removeItem('usuarioHelpDesk');
    usuarioLogado = null;
    document.getElementById('navbar').classList.add('oculto');
    document.getElementById('tela-usuario').classList.add('oculto');
    document.getElementById('tela-admin').classList.add('oculto');
    document.getElementById('tela-login').classList.remove('oculto');
}

// ============================================================================
// 2. BUSCAR CHAMADOS DO BANCO MYSQL (REQUISIÇÃO GET)
// ============================================================================
async function carregarChamados() {
    try {
        // Passa o perfil e o ID na URL para o backend saber se filtra ou traz tudo
        const url = `/api/chamados?perfil=${usuarioLogado.perfil}&usuario_id=${usuarioLogado.id}`;

        // Busca os dados na API
        const resposta = await fetch(url);

        // Converte o JSON recebido em um array JavaScript
        listaChamadosAtual = await resposta.json();

        // Desenha os dados na tela correspondente ao perfil
        if (usuarioLogado.perfil === 'admin') {
            atualizarKPIsAdmin();
            renderizarTabelaAdmin();
        } else {
            renderizarListaUsuario();
        }
    } catch (erro) {
        console.error('Erro ao carregar chamados:', erro);
    }
}

// ============================================================================
// 3. AÇÕES DA VISÃO DO USUÁRIO (ABRIR E LISTAR SEUS TICKETS)
// ============================================================================
document.getElementById('form-novo-chamado').addEventListener('submit', async (evento) => {
    evento.preventDefault();

    // Monta o objeto JSON com os dados digitados no formulário
    const novoChamado = {
        titulo: document.getElementById('chamado-titulo').value,
        categoria: document.getElementById('chamado-categoria').value,
        prioridade: document.getElementById('chamado-prioridade').value,
        descricao: document.getElementById('chamado-descricao').value,
        usuario_id: usuarioLogado.id
    };

    try {
        // Envia o JSON via POST para o server.js inserir no MySQL
        const resposta = await fetch('/api/chamados', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(novoChamado)
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            alert(dados.erro);
            return;
        }

        // Limpa o formulário, avisa o número do protocolo e atualiza a lista
        document.getElementById('form-novo-chamado').reset();
        alert(`Chamado #${dados.id} aberto com sucesso!`);
        carregarChamados();
    } catch (erro) {
        alert('Erro ao enviar chamado.');
    }
});

// Cria os cartões HTML dos chamados do colaborador
function renderizarListaUsuario() {
    const container = document.getElementById('lista-chamados-usuario');
    container.innerHTML = '';

    if (listaChamadosAtual.length === 0) {
        container.innerHTML = '<p class="texto-apoio">Você ainda não possui chamados abertos.</p>';
        return;
    }

    // Percorre cada chamado do array e monta o card visual
    listaChamadosAtual.forEach((chamado) => {
        // Troca espaço por hífen ('Em Andamento' -> 'Em-Andamento') para bater com a classe CSS
        const classeStatus = chamado.status.replace(' ', '-');

        // Mostra a resposta verde se a T.I. já preencheu 'solucao_ti', senão mostra aviso de espera
        const blocoSolucao = chamado.solucao_ti
            ? `<div class="resposta-ti"><strong>Resposta da T.I. (${escaparHTML(chamado.tecnico_responsavel)}):</strong> ${escaparHTML(chamado.solucao_ti)}</div>`
            : `<small style="color:#64748b;">Aguardando análise da equipe de T.I. (Técnico: ${escaparHTML(chamado.tecnico_responsavel)})</small>`;

        container.innerHTML += `
            <div class="item-chamado">
                <div class="item-chamado-topo">
                    <h4>#${chamado.id} - ${escaparHTML(chamado.titulo)}</h4>
                    <span class="badge status-${classeStatus}">${chamado.status}</span>
                </div>
                <p>${escaparHTML(chamado.descricao)}</p>
                <div style="font-size: 12px; color: #64748b; margin-bottom: 6px;">
                    <strong>Categoria:</strong> ${chamado.categoria} | 
                    <strong>Urgência:</strong> ${chamado.prioridade}
                </div>
                ${blocoSolucao}
            </div>
        `;
    });
}

// ============================================================================
// 4. AÇÕES DA VISÃO DO ADMIN T.I. (KPIs, TABELA, MODAL E EXCLUSÃO)
// ============================================================================
function atualizarKPIsAdmin() {
    // Conta quantos chamados existem em cada situação
    const total = listaChamadosAtual.length;
    const abertos = listaChamadosAtual.filter(c => c.status === 'Aberto').length;
    const andamento = listaChamadosAtual.filter(c => c.status === 'Em Andamento').length;
    const resolvidos = listaChamadosAtual.filter(c => c.status === 'Resolvido').length;

    // Atualiza os números nos 4 cartões do topo
    document.getElementById('kpi-total').textContent = total;
    document.getElementById('kpi-abertos').textContent = abertos;
    document.getElementById('kpi-andamento').textContent = andamento;
    document.getElementById('kpi-resolvidos').textContent = resolvidos;
}

// Preenche a tabela gerencial com todos os chamados
function renderizarTabelaAdmin() {
    const tbody = document.getElementById('tabela-chamados-admin');
    const filtro = document.getElementById('filtro-status').value;
    tbody.innerHTML = '';

    // Aplica o filtro do select ('Todos', 'Aberto', 'Em Andamento' ou 'Resolvido')
    const chamadosFiltrados = filtro === 'Todos'
        ? listaChamadosAtual
        : listaChamadosAtual.filter(c => c.status === filtro);

    if (chamadosFiltrados.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;">Nenhum chamado encontrado para este filtro.</td></tr>';
        return;
    }

    // Cria uma linha <tr> para cada chamado
    chamadosFiltrados.forEach((chamado) => {
        const classeStatus = chamado.status.replace(' ', '-');

        tbody.innerHTML += `
            <tr>
                <td><strong>#${chamado.id}</strong></td>
                <td>
                    ${escaparHTML(chamado.nome_usuario)}<br>
                    <small style="color:#64748b;">${escaparHTML(chamado.departamento)}</small>
                </td>
                <td>${escaparHTML(chamado.titulo)}</td>
                <td>${chamado.categoria}</td>
                <td><span class="prio-${chamado.prioridade}">${chamado.prioridade}</span></td>
                <td><span class="badge status-${classeStatus}">${chamado.status}</span></td>
                <td>${escaparHTML(chamado.tecnico_responsavel)}</td>
                <td>
                    <button class="btn btn-primario btn-pequeno" onclick="abrirModalAtendimento(${chamado.id})">
                        Atender
                    </button>
                    <button class="btn btn-sair btn-pequeno" onclick="excluirChamado(${chamado.id})">
                        Excluir
                    </button>
                </td>
            </tr>
        `;
    });
}

// Abre o modal de atendimento técnico carregando os dados do chamado clicado
function abrirModalAtendimento(idChamado) {
    // Procura o chamado correspondente dentro do array em memória
    const chamado = listaChamadosAtual.find(c => c.id === idChamado);
    if (!chamado) return;

    // Preenche os campos do modal
    document.getElementById('modal-chamado-id').value = chamado.id;
    document.getElementById('modal-titulo').textContent = `Atender Chamado #${chamado.id} - ${chamado.titulo}`;
    document.getElementById('modal-solicitante').textContent = `${chamado.nome_usuario} (${chamado.departamento})`;
    document.getElementById('modal-descricao').textContent = chamado.descricao;
    document.getElementById('modal-status').value = chamado.status;

    // Se o chamado ainda não tem técnico, preenche automaticamente com o nome do Admin logado
    document.getElementById('modal-tecnico').value =
        chamado.tecnico_responsavel === 'Não atribuído' ? usuarioLogado.nome : chamado.tecnico_responsavel;

    document.getElementById('modal-solucao').value = chamado.solucao_ti || '';

    // Remove a classe 'oculto' para mostrar o modal
    document.getElementById('modal-atendimento').classList.remove('oculto');
}

// Fecha o modal de atendimento
function fecharModal() {
    document.getElementById('modal-atendimento').classList.add('oculto');
}

// Envia a atualização técnica (Status + Parecer) para o MySQL via requisição PUT
document.getElementById('form-atendimento-ti').addEventListener('submit', async (evento) => {
    evento.preventDefault();

    const id = document.getElementById('modal-chamado-id').value;

    const dadosAtualizacao = {
        status: document.getElementById('modal-status').value,
        tecnico_responsavel: document.getElementById('modal-tecnico').value,
        solucao_ti: document.getElementById('modal-solucao').value
    };

    try {
        const resposta = await fetch(`/api/chamados/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dadosAtualizacao)
        });

        if (resposta.ok) {
            fecharModal();
            carregarChamados(); // Recarrega a tabela e atualiza os KPIs
        }
    } catch (erro) {
        alert('Erro ao salvar atendimento.');
    }
});

// Apaga um chamado do banco MySQL via requisição DELETE
async function excluirChamado(id) {
    if (!confirm(`Tem certeza que deseja excluir o chamado #${id}?`)) return;

    try {
        const resposta = await fetch(`/api/chamados/${id}`, {
            method: 'DELETE'
        });

        if (resposta.ok) {
            carregarChamados();
        }
    } catch (erro) {
        alert('Erro ao excluir chamado.');
    }
}

// Neutraliza tags HTML digitadas pelos usuários para evitar falhas de segurança (XSS)
function escaparHTML(texto) {
    if (!texto) return '';
    const div = document.createElement('div');
    div.textContent = texto;
    return div.innerHTML;
}