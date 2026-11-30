<div align="center">
  <img src="frontend/public/assets/qorvus-logo.png" width="120" alt="Qorvus" />
  <h1>Qorvus</h1>
  <p><b>Sistema web de gerenciamento interno para controle simplificado de estoque de pequenos comércios</b></p>
  <p>Projeto Integrador — ADS · IFPR</p>
  <p>
    <img src="https://img.shields.io/badge/STATUS-CONCLU%C3%8DDO-brightgreen" alt="Status: Concluído" />
    <img src="https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white" alt="Python" />
    <img src="https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white" alt="Angular" />
    <img src="https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white" alt="FastAPI" />
    <img src="https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white" alt="MySQL" />
  </p>
  <p>
    <a href="#-sobre-o-projeto">Sobre</a> •
    <a href="#-funcionalidades">Funcionalidades</a> •
    <a href="#-layout">Layout</a> •
    <a href="#-como-executar-o-projeto">Como executar</a> •
    <a href="#-tecnologias">Tecnologias</a> •
    <a href="#-autores">Autores</a> •
    <a href="#-licença">Licença</a>
  </p>
</div>

## Sobre o projeto

O **Qorvus** é um sistema web de gerenciamento interno voltado para o controle
simplificado de estoque de pequenos comércios (estabelecimentos de venda
varejista ou prestação de serviços de menor porte), oferecendo uma interface
intuitiva para login, cadastro, consulta e a baixa de produtos.


## Objetivos

**Objetivo geral:** projetar e desenvolver um sistema web de gerenciamento
interno voltado para o controle simplificado de estoque de pequenos comércios,
oferecendo uma interface intuitiva para login, cadastro, consulta e a baixa de
produtos.

**Objetivos específicos:**

- Controlar a movimentação de entradas e saídas, mantendo a contagem e o fluxo do estoque
- Registrar os logs de movimentação dos itens
- Adicionar filtros de busca
- Implementar sistema de notificações e alertas de estoque (quantidade mínima)

## Funcionalidades

- **Login em 2 etapas**
  - Senha (Argon2) + código de 6 dígitos por e-mail
  - Expira em 10 min, uso único, máx. 5 tentativas, reenvio com cooldown
  - Pré-token (`typ=pre_auth`) não acessa nenhuma rota protegida
- **Recuperação de senha**
  - Código por e-mail, sem revelar se o e-mail existe
- **Dashboard**
  - Métricas do período, gráfico semanal entradas × saídas
  - Estoque baixo e movimentações recentes
- **Catálogo**
  - Busca, filtros (categoria, preço, estoque baixo), paginação
- **Movimentações**
  - Entradas e saídas com trava de saldo
  - Quantidade do item só muda via movimentação
- **Relatórios**
  - Resumo por período, por categoria e valores de estoque, com CSV
- **Funcionários**
  - CRUD restrito a administradores, validações BR (CPF, telefone, admissão)
- **Notificações**
  - Sino com atividade da equipe + alertas de estoque baixo
- **Perfil**
  - Nome de exibição, foto e troca de senha

## Layout

Tema monocromático preto e branco.

### Web

| Login + 2FA | Dashboard |
| --- | --- |
| Tela de login, cadastro de empresa e verificação do código de 6 dígitos. | Métricas, gráfico semanal, estoque baixo e movimentações recentes. |

## Como executar o projeto

### Pré-requisitos

Antes de começar: [Git](https://git-scm.com), [Python 3.11+](https://www.python.org/),
[MySQL 8](https://dev.mysql.com/), [Node.js 22+](https://nodejs.org/) e conta
[Brevo](https://www.brevo.com/) (grátis, 300 e-mails/dia) com remetente verificado.

```bash
# Clone este repositório
$ git clone https://github.com/lvcxs-io/qorvus_storekeeper.git

# Acesse a pasta do projeto
$ cd qorvus_storekeeper
```

#### Banco de dados

No MySQL Workbench (ou cliente MySQL), execute uma vez:

`migrations/V001__schema.sql` — cria o schema `qorvus` completo (tabelas vazias).

> Rode com o cliente em UTF-8 para preservar acentos.

**Primeiro acesso:** cadastre sua empresa + administrador na tela de cadastro do app. O código 2FA chega por e-mail (Brevo).

#### Variáveis de ambiente

```bash
# Copie o molde e preencha
$ cp .env.example backend/.env
```

```env
DATABASE_URL=mysql+pymysql://USUARIO:SENHA@localhost:3306/qorvus
JWT_SECRET_KEY=CHAVE_ALEATORIA_COM_PELO_MENOS_32_CARACTERES
BREVO_API_KEY=xkeysib-SUA-CHAVE-AQUI
BREVO_FROM_EMAIL=noreply@seudominio.com
LOGIN_CODE_DEBUG_EXPOR=false
```

#### Rodando o Backend (FastAPI)

```powershell
# A partir da raiz, entre no backend e crie o venv
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt

# Inicie a API
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
# API: http://127.0.0.1:8000/api · Swagger: http://127.0.0.1:8000/api/docs
```

#### Rodando o Frontend (Angular)

```bash
# Em outro terminal, a partir da raiz
cd frontend
npm install
npm start
# App: http://localhost:4200
```

## Tecnologias

As seguintes ferramentas foram usadas no projeto:

#### **Frontend** ([Angular](https://angular.dev/) 22 + [TypeScript](https://www.typescriptlang.org/))

- [RxJS](https://rxjs.dev/) — observables e `forkJoin` nas páginas
- [Angular Router](https://angular.dev/guide/routing) + Guards + Interceptor Bearer
- Signals e `computed` para estado reativo

#### **Backend** ([FastAPI](https://fastapi.tiangolo.com/) + [Python](https://www.python.org/))

- [Pydantic v2](https://docs.pydantic.dev/) + [pydantic-settings](https://docs.pydantic.dev/latest/concepts/pydantic_settings/)
- [SQLAlchemy 2](https://www.sqlalchemy.org/) + [PyMySQL](https://pymysql.readthedocs.io/)
- [PyJWT](https://pyjwt.readthedocs.io/) (`typ=access` vs `typ=pre_auth`)
- [pwdlib Argon2](https://pwdlib.readthedocs.io/) — hash de senhas e códigos
- [Brevo API](https://www.brevo.com/) — envio do código por e-mail

#### **Banco de dados**

- [MySQL 8](https://dev.mysql.com/) (+ `migrations/` versionadas)

## Autores

- **Lucas Matheus Andrade Soares** — ADS · IFPR
- **Gabriella Pereira Cavalcante** — ADS · IFPR
- **Amanda Maito** — ADS · IFPR
