"""
Gerador de relatório PDF A4 profissional usando ReportLab.
Layout: capa com logo, tabela de resumo, tabela de transações, conclusão técnica.
"""
from io import BytesIO
from datetime import datetime
from typing import List

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    HRFlowable, KeepTogether, PageBreak
)
from reportlab.platypus.flowables import HRFlowable
from reportlab.lib.utils import ImageReader

from models.schemas import AnaliseResultado, StatusCredito, NivelRisco

# ── Paleta Império ────────────────────────────────────────────────────
COR_PRIMARIA   = colors.HexColor("#1A2E4A")   # Azul escuro
COR_SECUNDARIA = colors.HexColor("#C4992A")   # Dourado
COR_VALIDO     = colors.HexColor("#1A6B3A")   # Verde
COR_PARCIAL    = colors.HexColor("#B87A00")   # Âmbar
COR_EXCLUIDO   = colors.HexColor("#8B1A1A")   # Vermelho escuro
COR_LINHA_ALT  = colors.HexColor("#F4F6F9")   # Cinza bem claro
COR_HEADER_TB  = colors.HexColor("#1A2E4A")
COR_TEXTO      = colors.HexColor("#1C1C1C")


def _estilos():
    base = getSampleStyleSheet()
    return {
        "titulo":     ParagraphStyle("titulo",    fontSize=20, textColor=COR_PRIMARIA,
                                     fontName="Helvetica-Bold", alignment=TA_CENTER, spaceAfter=4),
        "subtitulo":  ParagraphStyle("subtitulo", fontSize=11, textColor=COR_SECUNDARIA,
                                     fontName="Helvetica-Bold", alignment=TA_CENTER, spaceAfter=2),
        "normal":     ParagraphStyle("normal",    fontSize=9, textColor=COR_TEXTO,
                                     fontName="Helvetica", spaceAfter=2),
        "negrito":    ParagraphStyle("negrito",   fontSize=9, textColor=COR_TEXTO,
                                     fontName="Helvetica-Bold", spaceAfter=2),
        "secao":      ParagraphStyle("secao",     fontSize=11, textColor=COR_PRIMARIA,
                                     fontName="Helvetica-Bold", spaceBefore=10, spaceAfter=4),
        "rodape":     ParagraphStyle("rodape",    fontSize=7, textColor=colors.grey,
                                     fontName="Helvetica", alignment=TA_CENTER),
        "risco_baixo": ParagraphStyle("risco_b", fontSize=13, textColor=COR_VALIDO,
                                      fontName="Helvetica-Bold", alignment=TA_CENTER),
        "risco_medio": ParagraphStyle("risco_m", fontSize=13, textColor=COR_PARCIAL,
                                      fontName="Helvetica-Bold", alignment=TA_CENTER),
        "risco_alto":  ParagraphStyle("risco_a", fontSize=13, textColor=COR_EXCLUIDO,
                                      fontName="Helvetica-Bold", alignment=TA_CENTER),
    }


def _header_footer(canvas, doc):
    canvas.saveState()
    w, h = A4
    # Header
    canvas.setFillColor(COR_PRIMARIA)
    canvas.rect(0, h - 1.5*cm, w, 1.5*cm, fill=1, stroke=0)
    canvas.setFillColor(colors.white)
    canvas.setFont("Helvetica-Bold", 9)
    canvas.drawString(1*cm, h - 1.0*cm, "IMPÉRIO CONSULTORIA HABITACIONAL  •  CRECI 9384 J")
    canvas.setFont("Helvetica", 8)
    canvas.drawRightString(w - 1*cm, h - 1.0*cm, f"Relatório de Análise Bancária de Crédito")

    # Footer
    canvas.setFillColor(COR_PRIMARIA)
    canvas.rect(0, 0, w, 1.0*cm, fill=1, stroke=0)
    canvas.setFillColor(colors.white)
    canvas.setFont("Helvetica", 7)
    canvas.drawString(1*cm, 0.35*cm,
        "Documento confidencial — uso exclusivo do corretor autorizado. "
        "Gerado automaticamente pelo Sistema Web de Análise Bancária.")
    canvas.drawRightString(w - 1*cm, 0.35*cm, f"Página {doc.page}")
    canvas.restoreState()


def _tabela_estilo_base(col_widths, header_cols=None):
    header_cols = header_cols or []
    style = [
        ("BACKGROUND", (0, 0), (-1, 0), COR_HEADER_TB),
        ("TEXTCOLOR",  (0, 0), (-1, 0), colors.white),
        ("FONTNAME",   (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE",   (0, 0), (-1, 0), 8),
        ("ALIGN",      (0, 0), (-1, 0), "CENTER"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, COR_LINHA_ALT]),
        ("FONTNAME",   (0, 1), (-1, -1), "Helvetica"),
        ("FONTSIZE",   (0, 1), (-1, -1), 7.5),
        ("GRID",       (0, 0), (-1, -1), 0.25, colors.HexColor("#CCCCCC")),
        ("TOPPADDING",    (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ("LEFTPADDING",   (0, 0), (-1, -1), 5),
    ]
    return style


def _cor_status(status: str) -> colors.Color:
    if status == StatusCredito.VALIDO:   return COR_VALIDO
    if status == StatusCredito.PARCIAL:  return COR_PARCIAL
    return COR_EXCLUIDO


def formatar_brl(valor: float) -> str:
    return f"R$ {valor:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def gerar_pdf_relatorio(resultado: AnaliseResultado, logo_bytes: bytes | None = None) -> bytes:
    buf = BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        topMargin=2.2*cm,
        bottomMargin=1.5*cm,
        leftMargin=1.5*cm,
        rightMargin=1.5*cm,
    )

    E = _estilos()
    story = []
    w_total = A4[0] - 3*cm  # largura útil

    # ── CAPA / CABEÇALHO ──────────────────────────────────────────────
    story.append(Spacer(1, 0.5*cm))

    if logo_bytes:
        try:
            from reportlab.platypus import Image as RLImage
            img = RLImage(BytesIO(logo_bytes), width=5*cm, height=2*cm)
            story.append(img)
            story.append(Spacer(1, 0.3*cm))
        except Exception:
            pass

    story.append(Paragraph("RELATÓRIO DE ANÁLISE BANCÁRIA DE CRÉDITO", E["titulo"]))
    story.append(Paragraph("Império Consultoria Habitacional — CRECI 9384 J", E["subtitulo"]))
    story.append(HRFlowable(width="100%", thickness=2, color=COR_SECUNDARIA, spaceAfter=8))

    # ── DADOS DO CLIENTE ──────────────────────────────────────────────
    story.append(Paragraph("1. DADOS DO CLIENTE", E["secao"]))

    dados_cliente = [
        ["Cliente:", resultado.nome_cliente,           "CPF:", resultado.cpf_cliente],
        ["Banco analisado:", resultado.banco_detectado, "Período:", resultado.periodo],
        ["Data do relatório:", datetime.now().strftime("%d/%m/%Y %H:%M"), "Protocolo:", resultado.analise_id[:8].upper()],
    ]
    t_cliente = Table(dados_cliente, colWidths=[3*cm, 6*cm, 3*cm, 5.5*cm])
    t_cliente.setStyle(TableStyle([
        ("FONTNAME",  (0, 0), (-1, -1), "Helvetica"),
        ("FONTSIZE",  (0, 0), (-1, -1), 8.5),
        ("FONTNAME",  (0, 0), (0, -1),  "Helvetica-Bold"),
        ("FONTNAME",  (2, 0), (2, -1),  "Helvetica-Bold"),
        ("TEXTCOLOR", (0, 0), (0, -1),  COR_PRIMARIA),
        ("TEXTCOLOR", (2, 0), (2, -1),  COR_PRIMARIA),
        ("ROWBACKGROUNDS", (0, 0), (-1, -1), [colors.white, COR_LINHA_ALT]),
        ("TOPPADDING",    (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING",   (0, 0), (-1, -1), 5),
        ("BOX", (0, 0), (-1, -1), 0.5, COR_PRIMARIA),
    ]))
    story.append(t_cliente)
    story.append(Spacer(1, 0.4*cm))

    # ── RESUMO EXECUTIVO ──────────────────────────────────────────────
    story.append(Paragraph("2. RESUMO EXECUTIVO", E["secao"]))

    estilo_risco = {
        NivelRisco.BAIXO: E["risco_baixo"],
        NivelRisco.MEDIO: E["risco_medio"],
        NivelRisco.ALTO:  E["risco_alto"],
    }.get(resultado.nivel_risco, E["risco_medio"])

    cor_risco_bg = {
        NivelRisco.BAIXO: colors.HexColor("#E8F5E9"),
        NivelRisco.MEDIO: colors.HexColor("#FFF8E1"),
        NivelRisco.ALTO:  colors.HexColor("#FFEBEE"),
    }.get(resultado.nivel_risco, colors.white)

    resumo_dados = [
        ["INDICADOR", "VALOR"],
        ["Média de renda (3 meses)", formatar_brl(resultado.media_renda_3m)],
        ["Renda considerada (conservadora)", formatar_brl(resultado.renda_considerada)],
        ["Score de risco", f"{resultado.score_risco}/100"],
        ["Nível de risco", resultado.nivel_risco.value],
        ["Total de transações analisadas", str(len(resultado.transacoes))],
        ["Meses de histórico", str(len(resultado.resumo_mensal))],
    ]
    t_resumo = Table(resumo_dados, colWidths=[10*cm, 7.5*cm])
    style_resumo = _tabela_estilo_base([10*cm, 7.5*cm])
    # Colorir linha do nível de risco
    for i, row in enumerate(resumo_dados):
        if row[0] == "Nível de risco":
            style_resumo.append(("TEXTCOLOR", (1, i), (1, i), _cor_status(
                StatusCredito.VALIDO if resultado.nivel_risco == NivelRisco.BAIXO
                else StatusCredito.PARCIAL if resultado.nivel_risco == NivelRisco.MEDIO
                else StatusCredito.EXCLUIDO
            )))
            style_resumo.append(("FONTNAME", (1, i), (1, i), "Helvetica-Bold"))
            style_resumo.append(("BACKGROUND", (0, i), (-1, i), cor_risco_bg))
    t_resumo.setStyle(TableStyle(style_resumo))
    story.append(t_resumo)
    story.append(Spacer(1, 0.4*cm))

    # ── RESUMO MENSAL ─────────────────────────────────────────────────
    story.append(Paragraph("3. RESUMO MENSAL", E["secao"]))

    header_mensal = ["Mês", "Total Créditos", "Créd. Válidos", "Créd. Parciais",
                     "Créd. Excluídos", "Total Débitos", "Renda Líquida"]
    linhas_mensal = [header_mensal]
    for r in resultado.resumo_mensal:
        linhas_mensal.append([
            r.mes,
            formatar_brl(r.total_creditos),
            formatar_brl(r.creditos_validos),
            formatar_brl(r.creditos_parciais),
            formatar_brl(r.creditos_excluidos),
            formatar_brl(r.total_debitos),
            formatar_brl(r.renda_liquida),
        ])
    cw_mensal = [2.2*cm, 2.8*cm, 2.6*cm, 2.6*cm, 2.6*cm, 2.6*cm, 2.6*cm]
    t_mensal = Table(linhas_mensal, colWidths=cw_mensal)
    style_mensal = _tabela_estilo_base(cw_mensal)
    style_mensal += [
        ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
        ("FONTNAME", (6, 1), (6, -1), "Helvetica-Bold"),
        ("TEXTCOLOR", (6, 1), (6, -1), COR_PRIMARIA),
    ]
    t_mensal.setStyle(TableStyle(style_mensal))
    story.append(t_mensal)
    story.append(Spacer(1, 0.4*cm))

    # ── DETALHAMENTO DE TRANSAÇÕES ────────────────────────────────────
    story.append(PageBreak())
    story.append(Paragraph("4. DETALHAMENTO DAS TRANSAÇÕES", E["secao"]))

    header_trans = ["Data", "Descrição", "Favorecido", "Valor", "Tipo", "Status", "Valor Consid."]
    linhas_trans = [header_trans]

    creditos = [t for t in resultado.transacoes if t.tipo == "C"]
    for t in creditos:
        linhas_trans.append([
            t.data[5:] + "/" + t.data[:4] if len(t.data) == 10 else t.data,  # DD/MM/AAAA
            (t.descricao[:30] + "…") if len(t.descricao) > 30 else t.descricao,
            (t.favorecido[:18] + "…") if t.favorecido and len(t.favorecido) > 18 else (t.favorecido or "—"),
            formatar_brl(t.valor),
            t.tipo,
            t.status.value,
            formatar_brl(t.valor_considerado),
        ])

    cw_trans = [1.8*cm, 5.5*cm, 3.5*cm, 2.4*cm, 1*cm, 2*cm, 2.3*cm]
    t_trans = Table(linhas_trans, colWidths=cw_trans, repeatRows=1)
    style_trans = _tabela_estilo_base(cw_trans)
    # Colorir coluna status
    for i, row in enumerate(linhas_trans[1:], start=1):
        status_val = row[5]
        cor = (COR_VALIDO if status_val == StatusCredito.VALIDO
               else COR_PARCIAL if status_val == StatusCredito.PARCIAL
               else COR_EXCLUIDO)
        style_trans.append(("TEXTCOLOR", (5, i), (5, i), cor))
        style_trans.append(("FONTNAME", (5, i), (5, i), "Helvetica-Bold"))
    style_trans.append(("ALIGN", (3, 0), (3, -1), "RIGHT"))
    style_trans.append(("ALIGN", (6, 0), (6, -1), "RIGHT"))
    t_trans.setStyle(TableStyle(style_trans))
    story.append(t_trans)
    story.append(Spacer(1, 0.4*cm))

    # ── OBSERVAÇÕES E CONCLUSÃO ───────────────────────────────────────
    story.append(Paragraph("5. OBSERVAÇÕES E CONCLUSÃO TÉCNICA", E["secao"]))
    for obs in resultado.observacoes:
        story.append(Paragraph(obs, E["normal"]))
        story.append(Spacer(1, 0.1*cm))

    story.append(Spacer(1, 0.5*cm))
    story.append(HRFlowable(width="100%", thickness=1, color=COR_SECUNDARIA))
    story.append(Spacer(1, 0.3*cm))
    story.append(Paragraph(
        f"Relatório gerado automaticamente em {datetime.now().strftime('%d/%m/%Y às %H:%M')} "
        f"pelo Sistema Web de Análise Bancária da Império Consultoria Habitacional.<br/>"
        f"Este documento é de uso exclusivo do corretor autorizado e não substitui análise "
        f"de crédito oficial realizada pela instituição financeira.",
        E["rodape"]
    ))

    doc.build(story, onFirstPage=_header_footer, onLaterPages=_header_footer)
    return buf.getvalue()
